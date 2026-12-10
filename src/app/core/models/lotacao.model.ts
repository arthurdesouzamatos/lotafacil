export interface Corte {
  /** Classificação do último aluno que ocupa a lotação. */
  classificacao: number;
  soma: number;
}

/**
 * - alocado: é a lotação atual do aluno
 * - fila: é a 1ª opção do aluno, está cheia, e ele aguarda vaga na fila
 * - cheia: 2ª ou 3ª opção acima da atual, mas cheia (só a 1ª opção tem fila)
 * - reserva: está na lista do aluno, mas abaixo da lotação atual (inativa)
 * - livre: o aluno não escolheu esta lotação
 * - observador: o aluno só acompanha; mostra a simulação, sem ações
 */
export type StatusLotacao = 'alocado' | 'fila' | 'cheia' | 'reserva' | 'livre' | 'observador';

export interface SituacaoNaLotacao {
  status: StatusLotacao;
  ordem?: number;
  posicaoFila?: number;
  /** Para "livre" e "observador": posição na fila caso escolha agora (ausente = entraria direto). */
  posicaoFilaSeEscolher?: number;
  /** Para "livre": que opção ela seria se escolhesse agora (null = já escolheu o máximo). */
  proximaOpcao?: number | null;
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
