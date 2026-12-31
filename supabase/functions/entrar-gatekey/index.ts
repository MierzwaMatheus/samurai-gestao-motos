import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "npm:jose@6";

/**
 * Edge Function: entrar-gatekey
 *
 * Troca o access token do GateKey por um token do Supabase da mesma pessoa.
 * A conta é achada pelo e-mail verificado, então o `auth.uid()` continua o de
 * sempre e as políticas de RLS, as fotos e o histórico não mudam.
 *
 * - O perfil do GateKey (`admin` ou `usuario`) manda na permissão.
 * - Usuário inativo em `usuarios` não entra.
 * - Quem foi convidado ganha a conta do Supabase no primeiro acesso.
 * - O refresh token do Supabase NÃO é devolvido: para renovar, o app volta
 *   aqui, e quem perdeu o acesso no GateKey não consegue.
 *
 * Header: Authorization: Bearer <access token do GateKey>
 * Resposta: { accessToken, expiraEm (segundos), usuarioId }
 *
 * Variáveis: GATEKEY_ISSUER, GATEKEY_CLIENT_ID e, só quando o endereço das
 * chaves não é `<issuer>/jwks` (dev), GATEKEY_JWKS_URL.
 */

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Permissao = "admin" | "usuario";

export interface PessoaGateKey {
  email: string;
  nome: string;
  permissao: Permissao;
}

export class ErroAcesso extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

function responder(status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export async function lerTokenGateKey(
  token: string,
  chaves: JWTVerifyGetKey,
  issuer: string,
  clientId: string
): Promise<PessoaGateKey> {
  let claims: Record<string, unknown>;
  try {
    const { payload } = await jwtVerify(token, chaves, {
      issuer,
      audience: clientId,
      algorithms: ["RS256"],
      typ: "at+jwt",
      requiredClaims: ["exp", "sub"],
    });
    claims = payload;
  } catch {
    throw new ErroAcesso(401, "Sessão inválida. Entre novamente.");
  }

  const access = claims.access as { profiles?: unknown } | undefined;
  const perfis = Array.isArray(access?.profiles) ? access.profiles : [];
  const permissao: Permissao | null = perfis.includes("admin")
    ? "admin"
    : perfis.includes("usuario")
      ? "usuario"
      : null;
  if (!permissao) {
    throw new ErroAcesso(403, "Sua conta não tem acesso ao Samurai.");
  }

  const profile = claims.profile as
    | { email?: unknown; email_verified?: unknown; name?: unknown }
    | undefined;
  if (typeof profile?.email !== "string" || profile.email_verified !== true) {
    throw new ErroAcesso(403, "Sua conta não tem um e-mail confirmado.");
  }
  const email = profile.email.trim().toLowerCase();
  const nome =
    typeof profile.name === "string" && profile.name.trim()
      ? profile.name.trim()
      : email.split("@")[0];
  return { email, nome, permissao };
}

let chavesRemotas: JWTVerifyGetKey | null = null;

export async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return responder(405, { error: "Método não permitido" });
  }

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const issuer = Deno.env.get("GATEKEY_ISSUER");
    const clientId = Deno.env.get("GATEKEY_CLIENT_ID");
    if (!url || !anonKey || !serviceKey || !issuer || !clientId) {
      throw new Error("Variáveis do Supabase ou do GateKey não configuradas");
    }

    const token = req.headers
      .get("authorization")
      ?.replace(/^Bearer\s+/i, "")
      .trim();
    if (!token) throw new ErroAcesso(401, "Sessão não informada.");

    chavesRemotas ??= createRemoteJWKSet(
      new URL(Deno.env.get("GATEKEY_JWKS_URL") || `${issuer}/jwks`)
    );
    const pessoa = await lerTokenGateKey(token, chavesRemotas, issuer, clientId);

    const semSessao = {
      auth: { persistSession: false, autoRefreshToken: false },
    };
    const admin = createClient(url, serviceKey, semSessao);

    // Só cria quando o e-mail ainda não tem conta; a senha não existe.
    const { error: erroCriar } = await admin.auth.admin.createUser({
      email: pessoa.email,
      email_confirm: true,
    });
    if (erroCriar && erroCriar.code !== "email_exists") throw erroCriar;

    // Gera o acesso sem mandar e-mail.
    const { data: link, error: erroLink } =
      await admin.auth.admin.generateLink({
        type: "magiclink",
        email: pessoa.email,
      });
    if (erroLink) throw erroLink;
    const usuarioId = link.user.id;

    const { data: usuario, error: erroUsuario } = await admin
      .from("usuarios")
      .select("permissao, ativo")
      .eq("id", usuarioId)
      .maybeSingle();
    if (erroUsuario) throw erroUsuario;

    if (usuario && !usuario.ativo) {
      throw new ErroAcesso(403, "Seu usuário está inativo.");
    }
    if (!usuario) {
      const { error } = await admin.from("usuarios").upsert(
        { id: usuarioId, ...pessoa, ativo: true },
        { onConflict: "id", ignoreDuplicates: true }
      );
      if (error) throw error;
    } else if (usuario.permissao !== pessoa.permissao) {
      const { error } = await admin
        .from("usuarios")
        .update({ permissao: pessoa.permissao })
        .eq("id", usuarioId);
      if (error) throw error;
    }

    const { data: sessao, error: erroSessao } = await createClient(
      url,
      anonKey,
      semSessao
    ).auth.verifyOtp({
      type: "magiclink",
      token_hash: link.properties.hashed_token,
    });
    if (erroSessao || !sessao.session) {
      throw erroSessao ?? new Error("Sessão não criada");
    }

    return responder(200, {
      accessToken: sessao.session.access_token,
      expiraEm: sessao.session.expires_in,
      usuarioId,
    });
  } catch (error) {
    if (error instanceof ErroAcesso) {
      return responder(error.status, { error: error.message });
    }
    console.error("[entrar-gatekey]", error);
    return responder(500, { error: "Não foi possível entrar agora." });
  }
}

if (import.meta.main) {
  Deno.serve(handler);
}
