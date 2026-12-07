export interface Corte {
  /** Classificação do último aluno que ocupa a lotação. */
  classificacao: number;
  soma: number;
}

/**
 * - alocado: é a lotação atual do aluno
 * - fila: o aluno quer esta lotação e está aguardando vaga
 * - reserva: está na lista do aluno, mas abaixo da lotação atual (inativa)
 * - livre: o aluno não escolheu esta lotação
 * - observador: o aluno só acompanha; mostra a simulação, sem ações
 */
export type StatusLotacao = 'alocado' | 'fila' | 'reserva' | 'livre' | 'observador';

export interface SituacaoNaLotacao {
  status: StatusLotacao;
  ordem?: number;
  posicaoFila?: number;
  /** Para "livre" e "observador": posição na fila caso escolha agora (ausente = entraria direto). */
  posicaoFilaSeEscolher?: number;
}

export interface LotacaoModel {
  id: number;
  unidade: string;
  departamento: string;
  vagas: number;
  ocupadas: number;
  naFila: number;
  /** null enquanto houver vaga livre. */
  corte: Corte | null;
  minhaSituacao?: SituacaoNaLotacao;
}

/** Candidato que está dentro da vaga de uma lotação. */
export interface CandidatoNaLotacao {
  id: number;
  classificacao: number;
  nome: string;
  tipoVaga: string;
  soma: number;
  turma: string | null;
  prioridadeMinima: boolean;
}

/** Lotação que alguém já ocupa, com quem está dentro das vagas. */
export interface LotacaoEscolhida extends LotacaoModel {
  ocupantes: CandidatoNaLotacao[];
  /** Quem queria esta lotação, mas ficou de fora porque está cheia (em ordem de classificação). */
  fila: CandidatoNaLotacao[];
}
