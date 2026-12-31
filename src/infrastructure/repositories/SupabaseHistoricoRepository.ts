import { supabase } from "@/infrastructure/supabase/client";
import { obterUsuarioId } from "@/infrastructure/auth/sessaoSupabase";
import { HistoricoRepository } from "@/domain/interfaces/HistoricoRepository";

export class SupabaseHistoricoRepository implements HistoricoRepository {
  async registrarAtividade(params: {
    entidadeTipo: "entrada" | "orcamento";
    entidadeId: string;
    acao: string;
    detalhes?: Record<string, any>;
  }): Promise<void> {
    const userId = await obterUsuarioId();

    const { error } = await supabase.from("historico_atividades").insert({
      entidade_tipo: params.entidadeTipo,
      entidade_id: params.entidadeId,
      acao: params.acao,
      detalhes: params.detalhes || {},
      user_id: userId,
    });

    if (error) {
      console.error(
        "[SupabaseHistoricoRepository] Erro ao registrar atividade:",
        error
      );
      throw new Error(`Erro ao registrar atividade: ${error.message}`);
    }
  }
}
