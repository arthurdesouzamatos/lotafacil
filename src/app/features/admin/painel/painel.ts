import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Auth } from '../../../core/services/auth';
import { mensagemDeErro } from '../../../core/auth-http';

/** Entrada da administração (/admin). */
@Component({
  imports: [FormsModule],
  selector: 'app-admin-painel',
  styleUrl: './painel.css',
  templateUrl: './painel.html',
})
export class Painel implements OnInit {
  private auth = inject(Auth);
  private router = inject(Router);

  senha = '';
  readonly carregando = signal(false);
  readonly erro = signal('');

  ngOnInit(): void {
    if (this.auth.tokenAdmin()) this.router.navigate(['/admin/alunos']);
  }

  entrar(): void {
    this.erro.set('');
    this.carregando.set(true);
    this.auth.loginAdmin(this.senha).subscribe({
      next: () => this.router.navigate(['/admin/alunos']),
      error: (e) => {
        this.carregando.set(false);
        this.erro.set(mensagemDeErro(e));
      }
    });
  }
}
