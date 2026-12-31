import { UsuarioApi } from "@/domain/interfaces/UsuarioApi";
import { ConvidarUsuarioInput, ResultadoConvite } from "@shared/types";

/** Caso de uso: convidar uma pessoa. Ela cria a própria senha no GateKey. */
export class ConvidarUsuarioUseCase {
  constructor(private usuarioApi: UsuarioApi) {}

  async execute(dados: ConvidarUsuarioInput): Promise<ResultadoConvite> {
    const email = dados.email.trim().toLowerCase();
    const nome = dados.nome.trim();
    if (!email || !nome) throw new Error("Nome e email são obrigatórios");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Email inválido");
    }
    if (nome.length < 2) {
      throw new Error("Nome deve ter pelo menos 2 caracteres");
    }
    return this.usuarioApi.convidar({ email, nome, permissao: dados.permissao });
  }
}
