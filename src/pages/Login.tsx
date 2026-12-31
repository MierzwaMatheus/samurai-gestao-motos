import { useState } from "react";
import { useGateKey } from "@gatekey/react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export default function Login() {
  const { signIn, signOut, erro } = useAuth();
  // Entrou no GateKey, mas o Samurai recusou: precisa sair para trocar de conta.
  const { isAuthenticated: contaRecusada } = useGateKey();
  const [enviando, setEnviando] = useState(false);

  const executar = async (acao: () => Promise<void>) => {
    setEnviando(true);
    try {
      await acao();
    } catch {
      toast.error("Não foi possível abrir o login. Tente novamente.");
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6">
      <Card className="card-samurai w-full max-w-md p-8">
        <div className="text-center mb-8">
          <h1 className="font-serif text-3xl text-foreground mb-2">
            Samurai Gestão
          </h1>
          <p className="font-sans text-sm text-foreground/60">
            Faça login para continuar
          </p>
        </div>

        {erro && (
          <p role="alert" className="mb-6 text-center text-sm text-red-500">
            {erro}
          </p>
        )}

        <Button
          className="w-full btn-samurai"
          disabled={enviando}
          onClick={() => executar(contaRecusada ? signOut : signIn)}
        >
          {enviando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {contaRecusada ? "Entrar com outra conta" : "Entrar"}
        </Button>
      </Card>
    </div>
  );
}
