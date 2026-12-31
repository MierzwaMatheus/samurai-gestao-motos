import { createUserManagementClient } from "@gatekey/react";
import { UsuarioApi } from "@/domain/interfaces/UsuarioApi";
import {
  AcessoPendente,
  ConvidarUsuarioInput,
  PermissaoUsuario,
  ResultadoConvite,
} from "@shared/types";
import { GATEKEY_ISSUER } from "@/infrastructure/auth/gatekey";

const mesmoEmail = (a: string | null, b: string) =>
  a?.trim().toLowerCase() === b.trim().toLowerCase();

const permissaoDe = (grants: { profile: string }[]): PermissaoUsuario =>
  grants.some(g => g.profile === "admin") ? "admin" : "usuario";

export class GateKeyUsuarioApi implements UsuarioApi {
  private readonly gatekey: ReturnType<typeof createUserManagementClient>;

  constructor(getAccessToken: () => Promise<string | null>) {
    this.gatekey = createUserManagementClient({
      issuer: GATEKEY_ISSUER,
      getAccessToken,
    });
  }

  async convidar(dados: ConvidarUsuarioInput): Promise<ResultadoConvite> {
    const r = await this.gatekey.inviteOrGrant({
      email: dados.email,
      name: dados.nome,
      grants: [{ profile: dados.permissao }],
    });
    return r.kind === "granted"
      ? { tipo: "liberado" }
      : { tipo: "convite", link: r.link, emailEnviado: r.emailSent };
  }

  async definirAcesso(
    email: string,
    nome: string,
    permissao: PermissaoUsuario | null
  ): Promise<void> {
    const conta = (await this.gatekey.listUsers()).find(u =>
      mesmoEmail(u.email, email)
    );
    if (conta) {
      await this.gatekey.setUserGrants(
        conta.userId,
        permissao ? [{ profile: permissao }] : []
      );
    } else if (permissao) {
      await this.convidar({ email, nome, permissao });
    }
  }

  async listarAcessos(): Promise<AcessoPendente[]> {
    const [contas, convites] = await Promise.all([
      this.gatekey.listUsers(),
      this.gatekey.listInvites(),
    ]);
    return [
      ...convites.map(c => ({
        id: c.inviteId,
        tipo: "convite" as const,
        email: c.email,
        nome: c.name || c.email,
        permissao: permissaoDe(c.grants),
      })),
      ...contas
        .filter(c => c.email && c.grants.length > 0)
        .map(c => ({
          id: c.userId,
          tipo: "liberado" as const,
          email: c.email!,
          nome: c.name || c.email!,
          permissao: permissaoDe(c.grants),
        })),
    ];
  }

  async cancelarPendente(pendente: AcessoPendente): Promise<void> {
    if (pendente.tipo === "convite") {
      await this.gatekey.setInviteGrants(pendente.id, []);
    } else {
      await this.gatekey.setUserGrants(pendente.id, []);
    }
  }
}
