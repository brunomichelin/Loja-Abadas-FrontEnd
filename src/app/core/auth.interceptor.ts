import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

/** Envia o JWT em toda chamada à API e leva ao login quando o servidor responde 401. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.token();
  const comToken = token && req.url.startsWith('/api')
    ? req.clone({ setHeaders: { Authorization: "Bearer " + token } })
    : req;
  return next(comToken).pipe(
    catchError((e: HttpErrorResponse) => {
      const ehLogin = req.url.includes('/api/auth/');
      if (e.status === 401 && !ehLogin) {
        auth.sair(false);
        router.navigate(['/login'], { queryParams: { voltar: router.url } });
      }
      return throwError(() => e);
    }),
  );
};

export function mensagemErro(e: unknown, padrao = 'Não foi possível concluir. Tente novamente.'): string {
  const err = e as HttpErrorResponse;
  if (err?.status === 0) return 'Sem conexão com o servidor.';
  const corpo = err?.error as { erro?: string; campos?: Record<string, string> } | undefined;
  if (corpo?.campos) return Object.values(corpo.campos).join(' ');
  return corpo?.erro ?? padrao;
}

