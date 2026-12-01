import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login {
  private router = inject(Router);

  matricula = '';
  senha = '';
  carregando = false;

  entrar() {
    this.carregando = true;

    // Provisório: depois será trocado pela chamada ao serviço Auth
    setTimeout(() => {
      this.carregando = false;
      this.router.navigate(['/aluno']);
    }, 800);
  }
}