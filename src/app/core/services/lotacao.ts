import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { LotacaoEscolhida, LotacaoModel } from '../models/lotacao.model';

@Injectable({ providedIn: 'root' })
export class Lotacao {
  private http = inject(HttpClient);

  listar(): Observable<LotacaoModel[]> {
    return this.http.get<LotacaoModel[]>('/api/lotacoes');
  }

  /** Só as lotações que alguém ocupa, com quem está dentro das vagas. */
  escolhidas(): Observable<LotacaoEscolhida[]> {
    return this.http.get<LotacaoEscolhida[]>('/api/lotacoes/escolhidas');
  }
}
