import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/services/auth';

/** Lotação ocupada, na versão pública: sem fila, notas ou classificação. */
export interface LotacaoPublica {
  id: number;
  unidade: string;
  departamento: string;
  vagas: number;
  /** Quem está dentro da vaga, em ordem alfabética. */
  nomes: string[];
}

/** De quanto em quanto tempo a página se atualiza sozinha. */
const INTERVALO_MS = 30_000;

/** Página aberta a qualquer pessoa: quem já está em cada lotação. Atualiza sozinha. */
@Component({
  selector: 'app-publico',
  imports: [RouterLink],
  templateUrl: './publico.html'
})
export class Publico implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  protected auth = inject(Auth);

  readonly lotacoes = signal<LotacaoPublica[]>([]);
  readonly carregando = signal(true);
  readonly erro = signal('');
  readonly atualizadoEm = signal<Date | null>(null);
  readonly busca = signal('');
  readonly segundos = INTERVALO_MS / 1000;
  private timer?: ReturnType<typeof setInterval>;

  readonly filtradas = computed(() => {
    const termo = normalizar(this.busca());
    if (!termo) return this.lotacoes();
    return this.lotacoes().filter(
      (l) => normalizar(l.unidade).includes(termo) || l.nomes.some((n) => normalizar(n).includes(termo))
    );
  });

  readonly totalPessoas = computed(() => this.lotacoes().reduce((s, l) => s + l.nomes.length, 0));

  ngOnInit(): void {
    this.atualizar();
    this.timer = setInterval(() => this.atualizar(), INTERVALO_MS);
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
  }

  atualizar(): void {
    this.http.get<LotacaoPublica[]>('/api/publico/escolhidas').subscribe({
      next: (l) => {
        this.lotacoes.set(l);
        this.carregando.set(false);
        this.erro.set('');
        this.atualizadoEm.set(new Date());
      },
      error: () => {
        this.carregando.set(false);
        this.erro.set('Não foi possível atualizar agora. Tentando de novo em instantes...');
      }
    });
  }

  hora(d: Date): string {
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
}

function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
