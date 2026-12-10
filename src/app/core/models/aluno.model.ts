export type TipoVaga = 'AC' | 'NEGRO' | 'PCD';

/**
 * - participante: está na lista oficial e escolhe lotação
 * - observador: não atingiu o perfil (ou ainda não entrou na lista); só acompanha
 */
/** complementar: primeira lista (Comunicado 335); 284: turma do Comunicado 284. */
export type Turma = 'complementar' | '284';

export type SituacaoCadastro = 'participante' | 'observador';

export interface AlunoModel {
  id: number;
  situacao: SituacaoCadastro;
  nome: string;
  matricula: string;
  /** Posição na ordem classificatória com reserva de vagas: define a prioridade de escolha. */
  classificacao: number | null;
  /** Posição na ordem geral (só pela nota). */
  ordemGeral: number | null;
  /** Só para observador: posição que teria se entrasse na lista hoje. */
  posicaoSimulada?: number;
  tipoVaga: TipoVaga;
  notaConcurso: number;
  notaProvao: number;
  soma: number;
  turma: Turma | null;
  /** Não passou: escolhe lotação, mas fica atrás de todos os aprovados. */
  prioridadeMinima?: boolean | number;
  /** Em quantas disciplinas do curso ficou abaixo de 7 (recuperação). 0 = aprovado direto. */
  recuperacoes?: number;
}
