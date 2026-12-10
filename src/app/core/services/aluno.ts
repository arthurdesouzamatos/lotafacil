import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { SituacaoAluno } from '../models/escolha.model';

/** Situação do aluno logado: lotação atual, escolhas e posições nas filas. */
@Injectable({ providedIn: 'root' })
export class Aluno {
  private http = inject(HttpClient);

  readonly situacao = signal<SituacaoAluno | null>(null);

  carregar(): Observable<SituacaoAluno> {
    return this.http.get<SituacaoAluno>('/api/me').pipe(tap((s) => this.situacao.set(s)));
  }

  /** Escolhe uma lotação ou entra na fila dela (fica acima da lotação atual). */
  /** Entra como a próxima opção; com comoPrimeira (pedido de troca), como 1ª opção. */
  escolher(lotacaoId: number, comoPrimeira = false): Observable<SituacaoAluno> {
    return this.http
      .post<SituacaoAluno>('/api/escolhas', { lotacaoId, comoPrimeira })
      .pipe(tap((s) => this.situacao.set(s)));
  }

  /** Sai da fila ou desiste da lotação. */
  remover(lotacaoId: number): Observable<SituacaoAluno> {
    return this.http
      .delete<SituacaoAluno>(`/api/escolhas/${lotacaoId}`)
      .pipe(tap((s) => this.situacao.set(s)));
  }

  /**
   * Desiste da lotação atual sem trocar: limpa a lista inteira (reservas e
   * pedidos de troca), para que nada assuma a vaga automaticamente.
   * O aluno fica sem lotação e precisa escolher de novo.
   */
  desistir(): Observable<SituacaoAluno> {
    return this.reordenar([]);
  }

  reordenar(lotacaoIds: number[]): Observable<SituacaoAluno> {
    return this.http
      .put<SituacaoAluno>('/api/escolhas', { lotacaoIds })
      .pipe(tap((s) => this.situacao.set(s)));
  }
}
