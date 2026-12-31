import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const gk = vi.hoisted(() => ({
  status: "unauthenticated" as string,
  user: null as { sub: string; email?: string } | null,
  error: null as Error | null,
  login: vi.fn(async () => {}),
  logout: vi.fn(async () => {}),
  getAccessToken: vi.fn(async () => "gk"),
}));
vi.mock("@gatekey/react", () => ({ useGateKey: () => ({ ...gk }) }));

const sessao = vi.hoisted(() => ({
  definirFonteGateKey: vi.fn(),
  limparSessao: vi.fn(),
  obterSessao: vi.fn(),
}));
vi.mock("@/infrastructure/auth/sessaoSupabase", () => sessao);

import { AuthProvider, useAuth } from "@/contexts/AuthContext";

function Tela() {
  const { user, loading, erro, signIn, signOut } = useAuth();
  return (
    <>
      <p data-testid="estado">
        {loading ? "carregando" : user ? user.id : (erro ?? "fora")}
      </p>
      <button onClick={() => void signIn()}>Entrar</button>
      <button onClick={() => void signOut()}>Sair</button>
    </>
  );
}
const tela = () => (
  <AuthProvider>
    <Tela />
  </AuthProvider>
);
const estado = () => screen.getByTestId("estado").textContent;

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  Object.assign(gk, { status: "unauthenticated", user: null, error: null });
});

describe("AuthContext — login pelo GateKey", () => {
  it("sem sessão no GateKey, fica fora e não pede sessão do Supabase", () => {
    render(tela());
    expect(estado()).toBe("fora");
    expect(sessao.obterSessao).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Entrar"));
    // Sempre pede a senha: o computador da oficina é compartilhado.
    expect(gk.login).toHaveBeenCalledWith({ extraParams: { prompt: "login" } });
  });

  it("com sessão no GateKey, usa o id da conta do Supabase", async () => {
    Object.assign(gk, { status: "authenticated", user: { sub: "gk1" } });
    sessao.obterSessao.mockResolvedValue({ usuarioId: "sb1" });
    render(tela());
    expect(estado()).toBe("carregando");
    await waitFor(() => expect(estado()).toBe("sb1"));
  });

  it("mostra o motivo quando o Samurai recusa a conta", async () => {
    Object.assign(gk, { status: "authenticated", user: { sub: "gk1" } });
    sessao.obterSessao.mockRejectedValue(new Error("Seu usuário está inativo."));
    render(tela());
    await waitFor(() => expect(estado()).toBe("Seu usuário está inativo."));
  });

  it("renovar a sessão não recarrega a tela, mesmo sem o email no token", async () => {
    Object.assign(gk, {
      status: "authenticated",
      user: { sub: "gk1", email: "a@b.c" },
    });
    sessao.obterSessao.mockResolvedValue({ usuarioId: "sb1" });
    const { rerender } = render(tela());
    await waitFor(() => expect(estado()).toBe("sb1"));
    Object.assign(gk, { user: { sub: "gk1" } });
    rerender(tela());
    expect(estado()).toBe("sb1");
    expect(sessao.obterSessao).toHaveBeenCalledOnce();
    expect(sessao.limparSessao).not.toHaveBeenCalled();
  });

  it("perdeu a sessão no GateKey: sai do Samurai na hora", async () => {
    Object.assign(gk, { status: "authenticated", user: { sub: "gk1" } });
    sessao.obterSessao.mockResolvedValue({ usuarioId: "sb1" });
    const { rerender } = render(tela());
    await waitFor(() => expect(estado()).toBe("sb1"));
    Object.assign(gk, { status: "unauthenticated", user: null });
    rerender(tela());
    await waitFor(() => expect(estado()).toBe("fora"));
    expect(sessao.limparSessao).toHaveBeenCalled();
  });

  it("renovação perdida: tenta entrar sozinho uma vez, sem pedir senha", async () => {
    const perdida = Object.assign(new Error("Sua sessão expirou."), {
      code: "refresh_failed",
    });
    Object.assign(gk, { error: perdida });
    const { unmount } = render(tela());
    expect(estado()).toBe("carregando");
    await waitFor(() =>
      expect(gk.login).toHaveBeenCalledWith({ extraParams: { prompt: "none" } })
    );
    unmount();
    // Voltou e falhou de novo: mostra a tela de entrada, sem ficar em círculo.
    render(tela());
    await waitFor(() => expect(estado()).toBe("Sua sessão expirou."));
    expect(gk.login).toHaveBeenCalledOnce();
  });

  it("sair limpa a sessão e sai do GateKey", async () => {
    render(tela());
    fireEvent.click(screen.getByText("Sair"));
    await waitFor(() => expect(gk.logout).toHaveBeenCalledOnce());
    expect(sessao.limparSessao).toHaveBeenCalled();
  });

  it("apaga a sessão que o login antigo deixou no navegador", () => {
    localStorage.setItem("sb-proj-auth-token", "x");
    localStorage.setItem("app-outro-valor", "manter");
    render(tela());
    expect(localStorage.getItem("sb-proj-auth-token")).toBeNull();
    expect(localStorage.getItem("app-outro-valor")).toBe("manter");
  });
});
