export type TipoVaga = 'AC' | 'NEGRO' | 'PCD';

/**
 * - participante: está na lista oficial e escolhe lotação
 * - observador: não atingiu o perfil (ou ainda não entrou na lista); só acompanha
 */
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
}
