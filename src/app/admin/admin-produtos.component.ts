import { Component, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { Produto, ROTULO_CATEGORIA } from '../core/models';
import { mensagemErro } from '../core/auth.interceptor';

@Component({
  selector: 'app-admin-produtos',
  standalone: true,
  imports: [RouterLink, CurrencyPipe],
  template: `
    <div class="acoes" style="margin:0 0 14px"><a class="btn" routerLink="/admin/produtos/novo">+ Novo produto</a></div>
    @if (erro()) { <div class="alerta erro">{{ erro() }}</div> }
    @if (lista(); as l) {
      <div class="tabela-rolagem">
        <table>
          <thead><tr><th>Produto</th><th>Categoria</th><th class="num">Preço base</th><th>Mín.</th><th>Personalizável</th><th>Situação</th><th></th></tr></thead>
          <tbody>
            @for (p of l; track p.id) {
              <tr>
                <td>{{ p.nome }}</td>
                <td>{{ cat[p.categoria] }}</td>
                <td class="num">{{ p.precoBase | currency: 'BRL' }}</td>
                <td>{{ p.qtdMinima }}</td>
                <td>{{ p.personalizavel ? 'Sim' : 'Não' }}</td>
                <td><span [class]="'selo ' + (p.ativo ? 'ok' : '')">{{ p.ativo ? 'Ativo' : 'Inativo' }}</span></td>
                <td><a [routerLink]="['/admin/produtos', p.id]">Editar</a></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class AdminProdutosComponent implements OnInit {
  private api = inject(ApiService);
  lista = signal<Produto[] | null>(null);
  erro = signal('');
  cat = ROTULO_CATEGORIA;

  ngOnInit(): void {
    this.api.adminProdutos().subscribe({ next: (l) => this.lista.set(l), error: (e) => this.erro.set(mensagemErro(e)) });
  }
}
