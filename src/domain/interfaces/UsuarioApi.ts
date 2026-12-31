import {
  AcessoPendente,
  ConvidarUsuarioInput,
  PermissaoUsuario,
  ResultadoConvite,
} from "@shared/types";

/** Acesso das pessoas ao sistema (quem entra e com qual permissão). */
export interface UsuarioApi {
  convidar(dados: ConvidarUsuarioInput): Promise<ResultadoConvite>;
  /** `permissao: null` tira o acesso. */
  definirAcesso(
    email: string,
    nome: string,
    permissao: PermissaoUsuario | null
  ): Promise<void>;
  /** Todos os convites e acessos liberados, inclusive de quem já entrou. */
  listarAcessos(): Promise<AcessoPendente[]>;
  cancelarPendente(pendente: AcessoPendente): Promise<void>;
}
