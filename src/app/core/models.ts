export type Papel = 'CLIENTE' | 'ADMIN';
export type Categoria = 'ABADA' | 'CAMISA_FUTEBOL';
export type AreaArte = 'FRENTE' | 'COSTAS' | 'MANGA_ESQ' | 'MANGA_DIR' | 'GOLA';
export type StatusArte = 'RASCUNHO' | 'ENVIADA' | 'APROVADA' | 'REPROVADA';
export type TipoEntrega = 'RETIRADA' | 'ENTREGA';
export type StatusPix = 'PENDENTE' | 'PAGO' | 'EXPIRADO' | 'ESTORNADO';
export type StatusPedido =
  | 'AGUARDANDO_PAGAMENTO' | 'PAGO' | 'ARTE_EM_ANALISE' | 'ARTE_REPROVADA' | 'EM_PRODUCAO'
  | 'AGUARDANDO_SALDO' | 'PRONTO' | 'ENVIADO' | 'ENTREGUE' | 'EXPIRADO' | 'CANCELADO';

export const ROTULO_STATUS: Record<StatusPedido, string> = {
  AGUARDANDO_PAGAMENTO: 'Aguardando pagamento',
  PAGO: 'Pago',
  ARTE_EM_ANALISE: 'Arte em análise',
  ARTE_REPROVADA: 'Arte reprovada',
  EM_PRODUCAO: 'Em produção',
  AGUARDANDO_SALDO: 'Aguardando saldo',
  PRONTO: 'Pronto',
  ENVIADO: 'Enviado',
  ENTREGUE: 'Entregue',
  EXPIRADO: 'PIX expirado',
  CANCELADO: 'Cancelado',
};

export const ROTULO_AREA: Record<AreaArte, string> = {
  FRENTE: 'Frente',
  COSTAS: 'Costas',
  MANGA_ESQ: 'Manga esquerda',
  MANGA_DIR: 'Manga direita',
  GOLA: 'Gola',
};

export const ROTULO_CATEGORIA: Record<Categoria, string> = {
  ABADA: 'Abadá',
  CAMISA_FUTEBOL: 'Camisa de futebol',
};

export interface Usuario { id: number; nome: string; email: string; papel: Papel; }
export interface AuthResp { token: string; usuario: Usuario; }

export interface Variacao { id?: number; tamanho: string; cor: string; corHex?: string | null; sku?: string | null; precoAdicional: number; }
export interface Area { id?: number; area: AreaArte; larguraCm: number; alturaCm: number; imagemBase?: string | null; }
export interface Produto {
  id: number; nome: string; descricao: string; categoria: Categoria; precoBase: number;
  personalizavel: boolean; qtdMinima: number; prazoProducaoDias: number; imagemUrl?: string | null;
  ativo: boolean; variacoes: Variacao[]; areas: Area[];
}

export interface EditorConfig { fontes: string[]; cores: string[]; maxCaracteresTexto: number; dpiMinimo: number; pxPorCm: number; }

export interface ListaNome { nome: string; numero: string; tamanho: string; }
export interface ArquivoArte { id: number; tipo: 'ORIGINAL' | 'PREVIA'; area: AreaArte | null; nomeOriginal: string; }
export interface Arte {
  id: number; produtoId: number; status: StatusArte; motivoReprovacao: string | null; versao: number;
  jsonElementos: string; observacao: string | null; confirmada: boolean; congelada: boolean;
  lista: ListaNome[]; arquivos: ArquivoArte[];
}

export interface CarrinhoItem {
  id: number; produtoId: number; produtoNome: string; variacaoId: number; tamanho: string; cor: string;
  quantidade: number; precoUnitario: number; subtotal: number; arteId: number | null;
  arteStatus: StatusArte | null; qtdMinima: number; personalizavel: boolean;
}
export interface Carrinho { itens: CarrinhoItem[]; total: number; }

export interface ItemPedido {
  id: number; produtoId: number; produtoNome: string; tamanho: string; cor: string; quantidade: number;
  precoUnitario: number; arte: Arte | null;
}
export interface Historico { de: StatusPedido | null; para: StatusPedido; usuario: string; em: string; observacao: string | null; }
export interface Pix { txid: string; valor: number; qrPayload: string; expiraEm: string; status: StatusPix; }
export interface Pedido {
  id: number; numero: string; status: StatusPedido; total: number; tipoEntrega: TipoEntrega;
  enderecoEntrega: string | null; prazoPrometido: string | null; codigoRastreio: string | null; criadoEm: string;
  clienteNome: string; clienteEmail: string; clienteCelular: string | null;
  itens: ItemPedido[]; historico: Historico[]; pix: Pix | null;
}
export interface PedidoResumo { id: number; numero: string; status: StatusPedido; total: number; criadoEm: string; clienteNome: string; qtdItens: number; }
export interface StatusPedidoResp { status: StatusPedido; pixStatus: StatusPix | null; }
export interface Pagina<T> { conteudo: T[]; pagina: number; totalPaginas: number; totalElementos: number; }
export interface Divergencia { id: number; txid: string; endToEndId: string; resultado: string; recebidoEm: string; payload: string; }
export interface VendasLinha { produto: string; quantidade: number; total: number; }

// ----- Estrutura da arte (JSON salvo em Arte.jsonElementos) -----
export type TipoElemento = 'texto' | 'numero' | 'imagem';

export interface ElementoArte {
  id: string;
  tipo: TipoElemento;
  area: AreaArte;
  /** texto/numero: conteúdo digitado. imagem: nome do arquivo (apenas informativo). */
  conteudo: string;
  /** Se definido, o conteúdo vem da linha da lista de nomes ('nome' ou 'numero'). */
  variavel?: 'nome' | 'numero' | null;
  fonte: string;
  cor: string;
  /** Texto: altura da fonte em cm. Imagem: largura em cm. */
  tamanhoCm: number;
  /** Centro do elemento, em cm a partir do canto superior esquerdo da área. */
  xCm: number;
  yCm: number;
  rotacao: number;
  /** Imagem: id do arquivo original já enviado ao servidor. */
  arquivoId?: number | null;
}

export interface ArteJson {
  versao: 1;
  variacaoId: number | null;
  elementos: ElementoArte[];
}
