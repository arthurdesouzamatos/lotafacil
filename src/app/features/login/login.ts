import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Auth } from '../../core/services/auth';
import { mascararCpf, mensagemDeErro } from '../../core/auth-http';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login {
  private router = inject(Router);
  private auth = inject(Auth);

  /** Vem preenchida quando o aluno chega da página de cadastro de senha. */
  identificador = inject(ActivatedRoute).snapshot.queryParamMap.get('inscricao') ?? '';
  cpf = '';
  readonly carregando = signal(false);
  readonly erro = signal('');

  formatarCpf(valor: string): void {
    this.cpf = mascararCpf(valor);
  }

  entrar(): void {
    this.erro.set('');
    if (!this.identificador.trim() || this.cpf.replace(/\D/g, '').length !== 11) {
      this.erro.set('Informe o nº de inscrição (ou o nome completo) e o CPF completo (11 dígitos).');
      return;
    }
    this.carregando.set(true);
    this.auth.login(this.identificador.trim(), this.cpf).subscribe({
      next: () => this.router.navigate(['/aluno']),
      error: (e) => {
        this.carregando.set(false);
        this.erro.set(mensagemDeErro(e));
      }
    });
  }
}
