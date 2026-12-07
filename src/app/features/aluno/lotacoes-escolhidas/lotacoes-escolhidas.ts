import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Lotacao } from '../../../core/services/lotacao';
import { Aluno } from '../../../core/services/aluno';
import { LotacaoEscolhida } from '../../../core/models/lotacao.model';
import { formatarSoma, mensagemDeErro } from '../../../core/auth-http';

/** Lotações já escolhidas e quem está dentro das vagas de cada uma (sem a fila). */
@Component({
  selector: 'app-lotacoes-escolhidas',
  imports: [FormsModule, RouterLink],
  templateUrl: './lotacoes-escolhidas.html'
})
export class LotacoesEscolhidas implements OnInit {
  private lotacaoService = inject(Lotacao);
  protected alunoService = inject(Aluno);

  readonly lotacoes = signal<LotacaoEscolhida[]>([]);
  readonly carregando = signal(true);
  readonly erro = signal('');
  readonly busca = signal('');
  readonly formatarSoma = formatarSoma;

  /** Busca pelo nome da unidade ou de um candidato. */
  readonly filtradas = computed(() => {
    const termo = normalizar(this.busca());
    if (!termo) return this.lotacoes();
    return this.lotacoes().filter(
      (l) =>
        normalizar(l.unidade).includes(termo) ||
        [...l.ocupantes, ...l.fila].some((c) => normalizar(c.nome).includes(termo))
    );
  });

  readonly meuId = computed(() => this.alunoService.situacao()?.aluno.id);

  ngOnInit(): void {
    if (!this.alunoService.situacao()) this.alunoService.carregar().subscribe({ error: () => {} });
    this.atualizar();
  }

  atualizar(): void {
    this.carregando.set(true);
    this.erro.set('');
    this.lotacaoService.escolhidas().subscribe({
      next: (l) => {
        this.lotacoes.set(l);
        this.carregando.set(false);
      },
      error: (e) => {
        this.carregando.set(false);
        this.erro.set(mensagemDeErro(e));
      }
    });
  }
}

function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
