import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="topo">
      <div class="container topo-in">
        <a routerLink="/" class="marca" aria-label="Garra Brasil - início">
          <img class="marca-simbolo" src="/assets/garra-brasil-mark.svg" alt="" />
          <span class="marca-texto">
            <span>Garra</span>
            <small>Brasil</small>
          </span>
        </a>
        <nav class="menu">
          <a routerLink="/" routerLinkActive="ativo" [routerLinkActiveOptions]="{ exact: true }">Catálogo</a>
          <a routerLink="/quem-somos" routerLinkActive="ativo">Quem somos</a>
          @if (auth.logado()) {
            <a routerLink="/carrinho" routerLinkActive="ativo">Carrinho</a>
            <a routerLink="/pedidos" routerLinkActive="ativo">Meus pedidos</a>
            @if (auth.admin()) {
              <a routerLink="/admin" routerLinkActive="ativo">Painel</a>
            }
            <button type="button" class="link" (click)="auth.sair()">Sair ({{ primeiroNome() }})</button>
          } @else {
            <a routerLink="/login" routerLinkActive="ativo">Entrar</a>
            <a routerLink="/cadastro" class="btn pequeno">Criar conta</a>
          }
        </nav>
      </div>
    </header>
    <main class="container principal">
      <router-outlet />
    </main>
    <footer class="rodape">
      <div class="container">Pagamento seguro via PIX · Peças personalizadas sob encomenda</div>
    </footer>
  `,
})
export class AppComponent {
  auth = inject(AuthService);

  primeiroNome(): string {
    return (this.auth.usuario()?.nome ?? '').split(' ')[0];
  }
}
