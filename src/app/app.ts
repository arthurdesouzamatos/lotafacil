import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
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

  /** A página pública aparece sozinha, sem o cabeçalho e o rodapé do sistema. */
  protected readonly telaPublica = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => (e as NavigationEnd).urlAfterRedirects.startsWith('/publico'))
    ),
    { initialValue: location.pathname.startsWith('/publico') }
  );

  sair(): void {
    const eraAdmin = this.auth.visualizando() !== null;
    this.auth.logout();
    this.router.navigate([eraAdmin ? '/admin/alunos' : '/login']);
  }
}
