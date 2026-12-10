import { AlunoModel } from './aluno.model';
import { LotacaoModel, SituacaoNaLotacao } from './lotacao.model';

export interface EscolhaModel extends SituacaoNaLotacao {
  lotacao: LotacaoModel;
}

export interface SituacaoAluno {
  aluno: AlunoModel;
  totalAlunos: number;
  /** Quantas lotações cada pessoa pode escolher (3). */
  maxEscolhas: number;
  lotacaoAtual: LotacaoModel | null;
  /** Lista de lotações desejadas, em ordem de preferência. */
  escolhas: EscolhaModel[];
}
