import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Auth } from './core/services/auth';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected auth = inject(Auth);
  private router = inject(Router);

  sair(): void {
    const eraAdmin = this.auth.visualizando() !== null;
    this.auth.logout();
    this.router.navigate([eraAdmin ? '/admin/alunos' : '/login']);
  }
}
