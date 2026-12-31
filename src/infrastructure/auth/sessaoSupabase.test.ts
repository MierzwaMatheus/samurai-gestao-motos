import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AcessoNegadoError,
  definirFonteGateKey,
  limparSessao,
  obterSessao,
  obterTokenSupabase,
  obterUsuarioId,
} from "./sessaoSupabase";

const fetchMock = vi.fn();
const responder = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status });
const ok = (n: number) =>
  responder(200, { accessToken: `sb-${n}`, expiraEm: 3600, usuarioId: "u1" });

beforeEach(() => {
  vi.useFakeTimers();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  limparSessao();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("sessaoSupabase", () => {
  it("sem login, não chama o servidor", async () => {
    expect(await obterTokenSupabase()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("troca o token do GateKey uma vez só, mesmo com pedidos juntos", async () => {
    fetchMock.mockResolvedValue(ok(1));
    definirFonteGateKey(async () => "gk");
    const [token, id] = await Promise.all([
      obterTokenSupabase(),
      obterUsuarioId(),
    ]);
    expect([token, id]).toEqual(["sb-1", "u1"]);
    await obterTokenSupabase();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer gk");
  });

  it("renova antes de vencer, passando de novo pelo GateKey", async () => {
    fetchMock.mockResolvedValueOnce(ok(1)).mockResolvedValueOnce(ok(2));
    const fonte = vi.fn(async () => "gk");
    definirFonteGateKey(fonte);
    await obterTokenSupabase();
    vi.advanceTimersByTime(3_545_000);
    expect(await obterTokenSupabase()).toBe("sb-2");
    expect(fonte).toHaveBeenCalledTimes(2);
  });

  it("acesso negado vira erro próprio, com a mensagem do servidor", async () => {
    fetchMock.mockResolvedValue(
      responder(403, { error: "Seu usuário está inativo." })
    );
    definirFonteGateKey(async () => "gk");
    await expect(obterSessao()).rejects.toThrow(AcessoNegadoError);
  });

  it("descarta a resposta que chega depois de sair", async () => {
    let soltar!: (r: Response) => void;
    fetchMock.mockReturnValue(new Promise(r => (soltar = r)));
    definirFonteGateKey(async () => "gk");
    const pedido = obterTokenSupabase();
    await Promise.resolve();
    limparSessao();
    soltar(ok(1));
    expect(await pedido).toBeNull();
    expect(await obterTokenSupabase()).toBeNull();
  });
});
