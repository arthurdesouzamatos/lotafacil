import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { EscolhaModel } from '../models/escolha.model';

@Injectable({ providedIn: 'root' })
export class Escolha {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:3000/api';

  salvar(escolhas: EscolhaModel[]): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/escolhas`, { escolhas });
  }

  listarMinhas(): Observable<EscolhaModel[]> {
    return this.http.get<EscolhaModel[]>(`${this.apiUrl}/escolhas/me`);
  }
}