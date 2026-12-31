import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  ReactNode,
} from "react";
import { useGateKey } from "@gatekey/react";
import {
  definirFonteGateKey,
  limparSessao,
  obterSessao,
} from "@/infrastructure/auth/sessaoSupabase";

export interface UsuarioLogado {
  id: string;
  email: string | null;
}

interface AuthContextType {
  user: UsuarioLogado | null;
  loading: boolean;
  /** Por que a entrada falhou, pronto para mostrar na tela. */
  erro: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** O login antigo guardava a sessão do Supabase no navegador. */
function apagarSessaoAntiga() {
  for (const chave of Object.keys(localStorage)) {
    if (/^sb-.+-auth-token/.test(chave)) localStorage.removeItem(chave);
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const {
    status,
    user: contaGateKey,
    error: erroGateKey,
    login,
    logout,
    getAccessToken,
  } = useGateKey();
  const sub = contaGateKey?.sub ?? null;
  const email = contaGateKey?.email ?? null;

  const [usuarioId, setUsuarioId] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(apagarSessaoAntiga, []);

  useEffect(() => {
    if (status !== "authenticated" || !sub) return;
    let ativo = true;
    setErro(null);
    definirFonteGateKey(() => getAccessToken());
    obterSessao()
      .then(sessao => {
        if (!ativo) return;
        if (sessao) setUsuarioId(sessao.usuarioId);
        else setErro("Não foi possível entrar agora.");
      })
      .catch((e: Error) => ativo && setErro(e.message));
    return () => {
      ativo = false;
      limparSessao();
      setUsuarioId(null);
    };
    // O email fica fora: a renovação do GateKey pode vir sem ele, e refazer a
    // entrada desmontaria a tela no meio de um cadastro.
  }, [status, sub, getAccessToken]);

  const user = useMemo(
    () => (usuarioId ? { id: usuarioId, email } : null),
    [usuarioId, email]
  );

  // Computador da oficina é compartilhado: depois de sair, o GateKey ainda lembra
  // da última conta. Sem isto, quem clica em Entrar cairia na conta de outro.
  const signIn = useCallback(() => login({ extraParams: { prompt: "login" } }), [login]);
  const signOut = useCallback(async () => {
    limparSessao();
    await logout();
  }, [logout]);

  const loading =
    status === "loading" || (status === "authenticated" && !user && !erro);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        erro: erro ?? erroGateKey?.message ?? null,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth deve ser usado dentro de um AuthProvider");
  }
  return context;
}
