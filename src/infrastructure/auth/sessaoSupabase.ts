/**
 * Sessão do Supabase obtida a partir do login no GateKey.
 *
 * O token fica só em memória. Perto de vencer, é pedido de novo com o token
 * atual do GateKey: quem perdeu o acesso lá não renova aqui.
 */
export interface SessaoSupabase {
  accessToken: string;
  usuarioId: string;
  venceEm: number;
}

/** A pessoa entrou no GateKey, mas não pode usar o Samurai. */
export class AcessoNegadoError extends Error {}

type FonteToken = () => Promise<string | null>;

const MARGEM_MS = 60_000;

let fonte: FonteToken | null = null;
let sessao: SessaoSupabase | null = null;
let emAndamento: Promise<SessaoSupabase | null> | null = null;

export function definirFonteGateKey(nova: FonteToken): void {
  fonte = nova;
}

export function limparSessao(): void {
  fonte = null;
  sessao = null;
  emAndamento = null;
}

async function trocar(tokenGateKey: string): Promise<SessaoSupabase> {
  const resposta = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/entrar-gatekey`,
    {
      method: "POST",
      headers: {
        apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
        Authorization: `Bearer ${tokenGateKey}`,
      },
    }
  );
  const corpo = await resposta.json().catch(() => ({}));
  if (!resposta.ok) {
    const mensagem = corpo.error || "Não foi possível entrar agora.";
    throw resposta.status === 403
      ? new AcessoNegadoError(mensagem)
      : new Error(mensagem);
  }
  return {
    accessToken: corpo.accessToken,
    usuarioId: corpo.usuarioId,
    venceEm: Date.now() + corpo.expiraEm * 1000,
  };
}

export async function obterSessao(): Promise<SessaoSupabase | null> {
  if (!fonte) return null;
  if (sessao && sessao.venceEm - MARGEM_MS > Date.now()) return sessao;
  if (emAndamento) return emAndamento;

  const fonteAtual = fonte;
  const pedido = (async () => {
    const token = await fonteAtual();
    const nova = token ? await trocar(token) : null;
    // Saiu (ou trocou de conta) enquanto a resposta vinha: descarta.
    if (fonte !== fonteAtual) return null;
    sessao = nova;
    return nova;
  })();
  emAndamento = pedido;
  try {
    return await pedido;
  } finally {
    if (emAndamento === pedido) emAndamento = null;
  }
}

export async function obterTokenSupabase(): Promise<string | null> {
  return (await obterSessao())?.accessToken ?? null;
}

export async function obterUsuarioId(): Promise<string | null> {
  return (await obterSessao())?.usuarioId ?? null;
}
