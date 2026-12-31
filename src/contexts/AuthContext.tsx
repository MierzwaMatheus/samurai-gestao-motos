import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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

  const [user, setUser] = useState<UsuarioLogado | null>(null);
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
        if (sessao) setUser({ id: sessao.usuarioId, email });
        else setErro("Não foi possível entrar agora.");
      })
      .catch((e: Error) => ativo && setErro(e.message));
    return () => {
      ativo = false;
      limparSessao();
      setUser(null);
    };
  }, [status, sub, email, getAccessToken]);

  const signIn = useCallback(() => login(), [login]);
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
