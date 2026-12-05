import { Component, computed, input, output, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LotacaoModel } from '../../core/models/lotacao.model';
import { formatarSoma } from '../../core/auth-http';

export type AcaoLotacao = { tipo: 'escolher' | 'remover' | 'desistir'; lotacao: LotacaoModel };

/** Tabela no computador; cartões no celular (abaixo de 768 px). */
@Component({
  selector: 'app-tabela-lotacoes',
  imports: [FormsModule, NgTemplateOutlet],
  templateUrl: './tabela-lotacoes.html'
})
export class TabelaLotacoes {
  readonly lotacoes = input.required<LotacaoModel[]>();
  /** "trocar": o aluno já tem lotação, e os botões falam em troca. */
  readonly modo = input<'escolher' | 'trocar'>('escolher');
  readonly ocupado = input(false);
  readonly acao = output<AcaoLotacao>();

  readonly busca = signal('');
  readonly departamento = signal('');
  readonly soComVaga = signal(false);

  readonly departamentos = computed(() => [...new Set(this.lotacoes().map((l) => l.departamento))]);

  readonly filtradas = computed(() => {
    const termo = normalizar(this.busca());
    return this.lotacoes().filter(
      (l) =>
        (!termo || normalizar(l.unidade).includes(termo)) &&
        (!this.departamento() || l.departamento === this.departamento()) &&
        (!this.soComVaga() || l.ocupadas < l.vagas)
    );
  });

  readonly formatarSoma = formatarSoma;
}

function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
