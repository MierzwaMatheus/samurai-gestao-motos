import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "npm:jose@6";
import { ErroAcesso, lerTokenGateKey } from "./index.ts";

const ISSUER = "https://auth.exemplo/t/clientes";
const { publicKey, privateKey } = await generateKeyPair("RS256");
const outra = await generateKeyPair("RS256");
const chaves = createLocalJWKSet({
  keys: [{ ...(await exportJWK(publicKey)), kid: "k", alg: "RS256" }],
});

const base = {
  access: { profiles: ["usuario"], permissions: [] },
  profile: { email: "Heitor@Oficina.test", email_verified: true, name: "Heitor" },
};
function assinar(
  claims: Record<string, unknown> = base,
  o: { iss?: string; aud?: string; exp?: string; typ?: string; chave?: CryptoKey } = {}
) {
  return new SignJWT(claims)
    .setProtectedHeader({ alg: "RS256", kid: "k", typ: o.typ ?? "at+jwt" })
    .setSubject("u1")
    .setIssuer(o.iss ?? ISSUER)
    .setAudience(o.aud ?? "samurai")
    .setExpirationTime(o.exp ?? "5m")
    .sign(o.chave ?? privateKey);
}
const ler = async (t: Promise<string>) =>
  lerTokenGateKey(await t, chaves, ISSUER, "samurai");
async function recusa(t: Promise<string>, status: number) {
  const e = await assertRejects(() => ler(t), ErroAcesso);
  assertEquals(e.status, status);
}

Deno.test("aceita token válido e normaliza o e-mail", async () => {
  assertEquals(await ler(assinar()), {
    email: "heitor@oficina.test",
    nome: "Heitor",
    permissao: "usuario",
  });
});
Deno.test("perfil admin vira permissão admin", async () => {
  const p = await ler(assinar({ ...base, access: { profiles: ["admin"] } }));
  assertEquals(p.permissao, "admin");
});
Deno.test("recusa outro emissor, outro app, vencido, id_token e chave falsa", async () => {
  await recusa(assinar(base, { iss: "https://auth.exemplo/t/outro" }), 401);
  await recusa(assinar(base, { aud: "oficina-ramirez" }), 401);
  await recusa(assinar(base, { exp: "-1m" }), 401);
  await recusa(assinar(base, { typ: "JWT" }), 401);
  await recusa(assinar(base, { chave: outra.privateKey }), 401);
});
Deno.test("recusa quem não tem perfil do Samurai ou e-mail confirmado", async () => {
  await recusa(assinar({ ...base, access: { profiles: ["cliente"] } }), 403);
  await recusa(assinar({ ...base, access: undefined }), 403);
  await recusa(assinar({ ...base, profile: { email: "a@b.c" } }), 403);
});
