import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { SituacaoAluno } from '../models/escolha.model';
import { Aluno } from './aluno';

const CHAVE_TOKEN = 'lotafacil.token';
const CHAVE_TOKEN_ADMIN = 'lotafacil.admin';

@Injectable({ providedIn: 'root' })
export class Auth {
  private http = inject(HttpClient);
  private alunoService = inject(Aluno);

  readonly token = signal<string | null>(sessionStorage.getItem(CHAVE_TOKEN));

  logado(): boolean {
    return this.token() !== null;
  }

  login(matricula: string, cpf: string): Observable<SituacaoAluno & { token: string }> {
    return this.http
      .post<SituacaoAluno & { token: string }>('/api/login', { matricula, cpf })
      .pipe(
        tap(({ token, ...situacao }) => {
          sessionStorage.setItem(CHAVE_TOKEN, token);
          this.token.set(token);
          this.alunoService.situacao.set(situacao);
        })
      );
  }

  /** Cadastra a senha do aluno: o CPF que ele informar passa a ser a senha. */
  cadastrarSenha(matricula: string, cpf: string): Observable<{ primeiroNome: string; matricula: string }> {
    return this.http.post<{ primeiroNome: string; matricula: string }>('/api/cadastrar-senha', { matricula, cpf });
  }

  logout(): void {
    sessionStorage.removeItem(CHAVE_TOKEN);
    this.token.set(null);
    this.alunoService.situacao.set(null);
  }

  // ---------- administração ----------
  readonly tokenAdmin = signal<string | null>(sessionStorage.getItem(CHAVE_TOKEN_ADMIN));

  loginAdmin(senha: string): Observable<{ token: string }> {
    return this.http.post<{ token: string }>('/api/admin/login', { senha }).pipe(
      tap(({ token }) => {
        sessionStorage.setItem(CHAVE_TOKEN_ADMIN, token);
        this.tokenAdmin.set(token);
      })
    );
  }

  logoutAdmin(): void {
    sessionStorage.removeItem(CHAVE_TOKEN_ADMIN);
    this.tokenAdmin.set(null);
  }
}
