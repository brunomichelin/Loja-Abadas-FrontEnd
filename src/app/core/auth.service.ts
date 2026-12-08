import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs/operators';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { AuthResp, Usuario } from './models';

const CHAVE = 'loja.sessao';

interface Sessao { token: string; usuario: Usuario; exp: number; }

@Injectable({ providedIn: 'root' })
export class AuthService {
  private api = inject(ApiService);
  private router = inject(Router);

  private sessao = signal<Sessao | null>(this.carregar());

  readonly usuario = computed(() => this.sessao()?.usuario ?? null);
  readonly logado = computed(() => this.sessao() !== null);
  readonly admin = computed(() => this.sessao()?.usuario.papel === 'ADMIN');

  token(): string | null {
    const s = this.sessao();
    if (!s) return null;
    if (s.exp * 1000 < Date.now()) {
      this.sair(false);
      return null;
    }
    return s.token;
  }

  login(email: string, senha: string): Observable<AuthResp> {
    return this.api.login(email, senha).pipe(tap((r) => this.guardar(r)));
  }

  cadastrar(d: { nome: string; cpf: string; email: string; celular: string; senha: string; aceiteTermos: boolean }): Observable<AuthResp> {
    return this.api.cadastro(d).pipe(tap((r) => this.guardar(r)));
  }

  sair(navegar = true): void {
    this.sessao.set(null);
    try { localStorage.removeItem(CHAVE); } catch { /* armazenamento indisponível */ }
    if (navegar) this.router.navigateByUrl('/');
  }

  private guardar(r: AuthResp): void {
    const s: Sessao = { token: r.token, usuario: r.usuario, exp: this.expiracao(r.token) };
    this.sessao.set(s);
    try { localStorage.setItem(CHAVE, JSON.stringify(s)); } catch { /* sem armazenamento: vale só nesta aba */ }
  }

  private carregar(): Sessao | null {
    try {
      const bruto = localStorage.getItem(CHAVE);
      if (!bruto) return null;
      const s = JSON.parse(bruto) as Sessao;
      return s.exp * 1000 > Date.now() ? s : null;
    } catch {
      return null;
    }
  }

  /** Lê o campo exp do JWT (apenas para saber quando expira; a validação real é do servidor). */
  private expiracao(token: string): number {
    try {
      const parte = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(parte)).exp as number;
    } catch {
      return Math.floor(Date.now() / 1000) + 3600;
    }
  }
}
