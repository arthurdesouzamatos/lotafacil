import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { SituacaoAluno } from '../models/escolha.model';
import { Aluno } from './aluno';

const CHAVE_TOKEN = 'lotafacil.token';
const CHAVE_TOKEN_ADMIN = 'lotafacil.admin';
const CHAVE_VISUALIZANDO = 'lotafacil.visualizando';

@Injectable({ providedIn: 'root' })
export class Auth {
  private http = inject(HttpClient);
  private alunoService = inject(Aluno);

  readonly token = signal<string | null>(sessionStorage.getItem(CHAVE_TOKEN));
  /** Nome do candidato quando a administração está vendo as páginas como ele (só leitura). */
  readonly visualizando = signal<string | null>(sessionStorage.getItem(CHAVE_VISUALIZANDO));

  logado(): boolean {
    return this.token() !== null;
  }

  /** identificador: nº de inscrição ou nome completo. */
  login(identificador: string, cpf: string): Observable<SituacaoAluno & { token: string }> {
    return this.http
      .post<SituacaoAluno & { token: string }>('/api/login', { identificador, cpf })
      .pipe(
        tap(({ token, ...situacao }) => {
          sessionStorage.setItem(CHAVE_TOKEN, token);
          this.token.set(token);
          this.alunoService.situacao.set(situacao);
        })
      );
  }

  /** Cadastra a senha do aluno: o CPF que ele informar passa a ser a senha. */
  cadastrarSenha(identificador: string, cpf: string): Observable<{ primeiroNome: string; matricula: string }> {
    return this.http.post<{ primeiroNome: string; matricula: string }>('/api/cadastrar-senha', { identificador, cpf });
  }

  logout(): void {
    sessionStorage.removeItem(CHAVE_TOKEN);
    sessionStorage.removeItem(CHAVE_VISUALIZANDO);
    this.token.set(null);
    this.visualizando.set(null);
    this.alunoService.situacao.set(null);
  }

  /** Administração: abre as páginas do candidato como ele as vê, sem poder alterar nada. */
  verComo(alunoId: number): Observable<SituacaoAluno & { token: string }> {
    return this.http.post<SituacaoAluno & { token: string }>(`/api/admin/alunos/${alunoId}/ver-como`, {}).pipe(
      tap(({ token, ...situacao }) => {
        sessionStorage.setItem(CHAVE_TOKEN, token);
        sessionStorage.setItem(CHAVE_VISUALIZANDO, situacao.aluno.nome);
        this.token.set(token);
        this.visualizando.set(situacao.aluno.nome);
        this.alunoService.situacao.set(situacao);
      })
    );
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
