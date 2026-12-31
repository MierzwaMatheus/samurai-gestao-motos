import { useEffect } from "react";
import { consumirDestino } from "@/infrastructure/auth/destinoLogin";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import Login from "@/pages/Login";
import Cadastro from "@/pages/Cadastro";
import Oficina from "@/pages/Oficina";
import Orcamentos from "@/pages/Orcamentos";
import Clientes from "@/pages/Clientes";
import Configuracoes from "@/pages/Configuracoes";
import Servicos from "@/pages/Servicos";
import Usuarios from "@/pages/Usuarios";
import { Relatorios } from "@/pages/Relatorios";
import { Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { StorageInfoProvider } from "./contexts/StorageInfoContext";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { SupabaseStorageApi } from "./infrastructure/storage/SupabaseStorageApi";
import { Loader2 } from "lucide-react";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const [, setLocation] = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  if (!user) {
    setLocation("/login");
    return null;
  }

  return <>{children}</>;
}

function DepoisDoLogin() {
  const [, setLocation] = useLocation();
  useEffect(() => {
    setLocation(consumirDestino(), { replace: true });
  }, [setLocation]);
  return null;
}

function Router() {
  const { user, loading } = useAuth();
  const [location] = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  // Redireciona para login se não autenticado e não estiver na página de login
  if (!user && location !== "/login") {
    return <Login />;
  }

  // Acabou de entrar: abre a página pedida antes do login (ou o início)
  if (user && (location === "/login" || location === "/callback")) {
    return <DepoisDoLogin />;
  }

  return (
    <Switch>
      <Route path={"/login"} component={Login} />
      <Route path={"/"}>
        <ProtectedRoute>
          <Cadastro />
        </ProtectedRoute>
      </Route>
      <Route path={"/oficina"}>
        <ProtectedRoute>
          <Oficina />
        </ProtectedRoute>
      </Route>
      <Route path={"/orcamentos"}>
        <ProtectedRoute>
          <Orcamentos />
        </ProtectedRoute>
      </Route>
      <Route path={"/clientes"}>
        <ProtectedRoute>
          <Clientes />
        </ProtectedRoute>
      </Route>
      <Route path={"/configuracoes"}>
        <ProtectedRoute>
          <Configuracoes />
        </ProtectedRoute>
      </Route>
      <Route path={"/servicos"}>
        <ProtectedRoute>
          <Servicos />
        </ProtectedRoute>
      </Route>
      <Route path={"/usuarios"}>
        <ProtectedRoute>
          <Usuarios />
        </ProtectedRoute>
      </Route>
      <Route path={"/relatorios"}>
        <ProtectedRoute>
          <Relatorios />
        </ProtectedRoute>
      </Route>
      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ThemeProvider
          defaultTheme="light"
          switchable
        >
          <StorageInfoProvider storageApi={new SupabaseStorageApi()}>
            <TooltipProvider>
              <Toaster />
              <Router />
            </TooltipProvider>
          </StorageInfoProvider>
        </ThemeProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
