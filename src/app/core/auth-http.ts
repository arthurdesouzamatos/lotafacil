import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { Auth } from './services/auth';

/** Envia o token (do aluno ou do admin) e, se a sessão expirar, volta para o login. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(Auth);
  const router = inject(Router);
  const ehAdmin = req.url.startsWith('/api/admin/');
  const token = ehAdmin ? auth.tokenAdmin() : auth.token();
  const comToken = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(comToken).pipe(
    catchError((erro: HttpErrorResponse) => {
      if (erro.status === 401 && !req.url.endsWith('/login')) {
        if (ehAdmin) {
          auth.logoutAdmin();
          router.navigate(['/admin']);
        } else {
          auth.logout();
          router.navigate(['/login']);
        }
      }
      return throwError(() => erro);
    })
  );
};

export const authGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  return auth.logado() ? true : inject(Router).createUrlTree(['/login']);
};

export const adminGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  return auth.tokenAdmin() ? true : inject(Router).createUrlTree(['/admin']);
};

/** Confere os dígitos verificadores do CPF (evita erro de digitação no cadastro). */
export function cpfValido(cpf: string): boolean {
  const d = cpf.replace(/\D/g, '');
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  for (const n of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    if (((soma * 10) % 11) % 10 !== Number(d[n])) return false;
  }
  return true;
}

/** Extrai a mensagem de erro enviada pela API. */
export function mensagemDeErro(erro: unknown): string {
  if (erro instanceof HttpErrorResponse) {
    if (erro.status === 0) return 'Servidor indisponível. Tente novamente em instantes.';
    return erro.error?.erro ?? 'Algo deu errado. Tente novamente.';
  }
  return 'Algo deu errado. Tente novamente.';
}

/** Aplica a máscara 000.000.000-00. */
export function mascararCpf(valor: string): string {
  return valor
    .replace(/\D/g, '')
    .slice(0, 11)
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1-$2');
}

export function textoDesistencia(unidade: string): string {
  return (
    `Desistir de ${unidade}?\n\n` +
    'A vaga passa para o próximo da fila, e seus pedidos de troca e opções reserva também serão cancelados. ' +
    'Você ficará sem lotação e precisará escolher de novo, conforme as vagas disponíveis para a sua classificação.'
  );
}

export function formatarSoma(n: number): string {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
