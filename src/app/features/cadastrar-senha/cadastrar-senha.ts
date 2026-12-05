import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { Auth } from '../../core/services/auth';
import { cpfValido, mascararCpf, mensagemDeErro } from '../../core/auth-http';

/**
 * Cadastro de senha: o sistema não conhece os CPFs. O aluno informa o nº de
 * inscrição (ou o nome completo) e o CPF, e o CPF passa a ser a senha.
 */
@Component({
  selector: 'app-cadastrar-senha',
  imports: [FormsModule, RouterLink],
  templateUrl: './cadastrar-senha.html'
})
export class CadastrarSenha {
  private auth = inject(Auth);
  private campoIdentificador = viewChild<ElementRef<HTMLInputElement>>('campoIdentificador');

  identificador = '';
  cpf = '';
  cpfConfirmacao = '';
  readonly carregando = signal(false);
  readonly erro = signal('');
  readonly confirmado = signal<{ primeiroNome: string; matricula: string } | null>(null);

  formatarCpf(valor: string): void {
    this.cpf = mascararCpf(valor);
  }

  formatarConfirmacao(valor: string): void {
    this.cpfConfirmacao = mascararCpf(valor);
  }

  cadastrar(): void {
    this.erro.set('');
    if (!this.identificador.trim()) return this.erro.set('Informe o seu nº de inscrição ou o seu nome completo.');
    if (!cpfValido(this.cpf)) return this.erro.set('CPF inválido. Confira os números.');
    if (this.cpf !== this.cpfConfirmacao) return this.erro.set('Os dois CPFs digitados não são iguais.');

    this.carregando.set(true);
    this.auth.cadastrarSenha(this.identificador.trim(), this.cpf).subscribe({
      next: (r) => {
        this.carregando.set(false);
        this.confirmado.set(r);
      },
      error: (e) => {
        this.carregando.set(false);
        this.erro.set(mensagemDeErro(e));
        if (e instanceof HttpErrorResponse && e.status === 404) {
          setTimeout(() => this.campoIdentificador()?.nativeElement.select());
        }
      }
    });
  }
}
