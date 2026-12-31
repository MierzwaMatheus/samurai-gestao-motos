// Tipos compartilhados entre frontend e backend

export type EntryType = "entrada" | "orcamento";

export interface Endereco {
  cep: string;
  rua: string;
  bairro: string;
  cidade: string;
  estado: string;
  coordenadas?: {
    latitude: number;
    longitude: number;
  };
}

export interface ServicoSelecionado {
  tipoServicoId: string;
  quantidade: number;
  comOleo?: boolean;
}

export interface ServicoPersonalizadoInput {
  nome: string;
  valor: number;
  quantidade: number;
}

export type TipoPreco = "oficina" | "particular";

export interface DadosCadastro {
  tipo: EntryType;
  cliente: string;
  clienteId?: string; // ID do cliente existente quando usar cliente existente
  entradaId?: string; // ID da entrada existente quando em modo de edição
  orcamentoId?: string; // ID do orçamento quando editando a partir de um orçamento
  telefone?: string;
  cpfCnpj?: string; // CPF ou CNPJ do cliente (opcional)
  endereco?: string;
  cep?: string;
  moto: string;
  marca?: string;
  ano?: string;
  cilindrada?: string;
  placa?: string;
  finalNumeroQuadro?: string;
  valorCobrado?: number; // Calculado automaticamente, não editável
  descricao?: string;
  observacoes?: string;
  fotos: string[];
  frete: number | null; // null quando for retirada, number quando for frete
  isRetirada?: boolean; // Indica se é retirada (frete = null) ou frete
  dataOrcamento?: Date;
  dataEntrada?: Date;
  dataEntrega?: Date;
  enderecoCompleto?: Endereco;
  tipoPreco?: TipoPreco; // "oficina" (padrão) ou "particular"
  servicos?: ServicoSelecionado[]; // Tipos de serviço com quantidade
  servicosPersonalizados?: ServicoPersonalizadoInput[]; // Serviços personalizados (não salvos na tabela)
}

export interface Cliente {
  id: string;
  nome: string;
  telefone?: string;
  email?: string;
  endereco?: string;
  cep?: string;
  cpfCnpj?: string; // Opcional; sai impresso na OS quando preenchido
  numeroServicos: number;
  criadoEm: Date;
  atualizadoEm: Date;
}

export interface Moto {
  id: string;
  clienteId: string;
  modelo: string;
  marca?: string;
  ano?: string;
  cilindrada?: string;
  placa?: string;
  finalNumeroQuadro?: string;
  criadoEm: Date;
  atualizadoEm: Date;
}

export type FormaPagamento = "pix" | "credito" | "debito" | "boleto";
export type StatusPagamento = "pendente" | "pago";

export interface RelatorioExcelRow {
  "Data Entrada": string | null;
  "Data Saída": string | null;
  "Nome Cliente": string;
  Telefone: string | null;
  "Modelo Moto": string;
  Placa: string | null;
  "Forma Pagamento": string | null;
  "Status Pagamento": string | null;
  "Valor Serviço": number;
  Frete: number;
  Total: number;
}

export interface Entrada {
  id: string;
  tipo: EntryType;
  clienteId: string;
  motoId: string;
  endereco?: string;
  cep?: string;
  telefone?: string;
  frete: number | null; // null quando for retirada
  valorCobrado?: number;
  descricao?: string;
  observacoes?: string;
  dataOrcamento?: Date;
  dataEntrada?: Date;
  dataEntrega?: Date;
  status: "pendente" | "alinhando" | "concluido";
  statusEntrega?: "pendente" | "entregue" | "retirado";
  progresso: number;
  finalNumeroQuadro?: string;
  osAssinadaUrl?: string;
  fotosStatus?: FotoStatus[];
  tipoPreco?: TipoPreco;
  dataConclusao?: Date | null;
  formaPagamento?: FormaPagamento | null;
  statusPagamento?: StatusPagamento | null;
  dataPagamento?: Date | null;
  criadoEm: Date;
  atualizadoEm: Date;
}

export interface Orcamento {
  id: string;
  entradaId: string;
  valor: number;
  dataExpiracao: Date;
  status: "ativo" | "expirado" | "convertido";
  criadoEm: Date;
  atualizadoEm: Date;
}

export interface Foto {
  id: string;
  entradaId: string;
  url: string;
  /**
   * Caminho (path) da variante thumbnail no bucket. `null` para
   * `documento` (que mantém 1 upload único) e para fotos legadas
   * anteriores à pipeline de 2 variantes — neste último caso o
   * consumer deve cair no `url` (já assinado).
   */
  thumbPath?: string | null;
  /**
   * Caminho (path) da variante em alta resolução no bucket. Mesmo
   * fallback para `url` em fotos legadas sem essa coluna.
   */
  fullPath?: string | null;
  tipo: "moto" | "status" | "documento";
  criadoEm: Date;
}

export interface FotoStatus {
  url: string;
  thumbPath?: string | null;
  fullPath?: string | null;
  data: Date;
  observacao?: string;
  progresso: number;
}

// Tipos para visualização (com joins)
export interface OrcamentoCompleto extends Orcamento {
  cliente: string;
  telefone?: string;
  moto: string;
  marca?: string;
  ano?: string;
  cilindrada?: string;
  placa?: string;
  finalNumeroQuadro?: string;
  descricao?: string;
  frete: number | null; // null quando for retirada
  fotoMoto?: Foto; // Foto da primeira foto do tipo "moto"
  endereco?: string;
  cep?: string;
  valorCobrado?: number;
  dataOrcamento?: Date;
  tiposServico?: TipoServicoComQuantidade[];
  servicosPersonalizados?: ServicoPersonalizado[];
}

export interface MotoCompleta extends Moto {
  entradaId: string;
  cliente: string;
  telefone?: string;
  status: "pendente" | "alinhando" | "concluido";
  /**
   * Espelha `entrada.status_entrega` para que a UI possa fazer o split
   * entre Em Andamento / Concluídos sem precisar voltar ao banco.
   * Valores: "pendente" | "entregue" | "retirado".
   */
  statusEntrega?: "pendente" | "entregue" | "retirado";
  progresso: number;
  dataConclusao?: Date | null;
  formaPagamento?: FormaPagamento | null;
  statusPagamento?: StatusPagamento | null;
  fotosStatus?: FotoStatus[];
  /**
   * Fotos do tipo "moto" (cadastradas no orçamento). Cada entrada é
   * `Foto` completa — com `thumbPath`/`fullPath` quando a foto passou
   * pela pipeline de 2 variantes; `null` em fotos legadas anteriores
   * a essa pipeline (consumers caem no `url`).
   */
  fotos: Foto[];
  tiposServico?: TipoServicoComQuantidade[];
  servicosPersonalizados?: ServicoPersonalizado[];
}

export interface TipoServico {
  id: string;
  nome: string;
  categoria?: "padrao" | "alinhamento";
  precoOficina: number;
  precoParticular: number;
  precoOficinaComOleo?: number;
  precoOficinaSemOleo?: number;
  precoParticularComOleo?: number;
  precoParticularSemOleo?: number;
  quantidadeServicos: number;
  criadoEm: Date;
  atualizadoEm: Date;
}

// Tipo legado para compatibilidade (será removido gradualmente)
export interface TipoServicoLegado {
  id: string;
  nome: string;
  valor: number; // Mapeia para precoOficina
  quantidadeServicos: number;
  criadoEm: Date;
  atualizadoEm: Date;
}

export interface TipoServicoComQuantidade extends TipoServico {
  quantidade: number; // Quantidade usada nesta entrada/orçamento
  comOleo?: boolean;
}

export interface ServicoPersonalizado {
  id: string;
  entradaId: string;
  nome: string;
  valor: number;
  quantidade: number;
  criadoEm: Date;
}

export interface ConfiguracaoFrete {
  id: string;
  cepOrigem: string;
  valorPorKm: number;
  criadoEm: Date;
  atualizadoEm: Date;
}

export type PermissaoUsuario = "admin" | "usuario";

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  permissao: PermissaoUsuario;
  ativo: boolean;
  criadoEm: Date;
  atualizadoEm: Date;
  criadoPor?: string;
}

export interface ConvidarUsuarioInput {
  email: string;
  nome: string;
  permissao: PermissaoUsuario;
}

export type ResultadoConvite =
  | { tipo: "liberado" }
  | { tipo: "convite"; link: string | null; emailEnviado: boolean };

/** Convite não aceito, ou acesso liberado de quem ainda não entrou. */
export interface AcessoPendente {
  id: string;
  tipo: "convite" | "liberado";
  email: string;
  nome: string;
  permissao: PermissaoUsuario;
}

export interface AtualizarUsuarioInput {
  nome?: string;
  permissao?: PermissaoUsuario;
  ativo?: boolean;
}
