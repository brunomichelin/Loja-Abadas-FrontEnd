import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <h1>Painel do lojista</h1>
    <nav class="admin-menu" aria-label="Painel">
      <a routerLink="/admin/pedidos" routerLinkActive="ativo">Pedidos</a>
      <a routerLink="/admin/produtos" routerLinkActive="ativo">Produtos</a>
      <a routerLink="/admin/relatorios" routerLinkActive="ativo">Relatórios</a>
      <a routerLink="/admin/divergencias" routerLinkActive="ativo">Divergências de pagamento</a>
    </nav>
    <router-outlet />
  `,
})
export class AdminLayoutComponent {}
