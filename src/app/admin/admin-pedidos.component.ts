import { Component, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { Pagina, PedidoResumo, ROTULO_STATUS, StatusPedido } from '../core/models';
import { mensagemErro } from '../core/auth.interceptor';
import { classeStatus } from '../shared/util';

@Component({
  selector: 'app-admin-pedidos',
  standalone: true,
  imports: [FormsModule, RouterLink, CurrencyPipe, DatePipe],
  template: `
    <div class="card linha">
      <div>
        <label for="st">Situação</label>
        <select id="st" [(ngModel)]="status" (ngModelChange)="pagina = 0; carregar()">
          <option value="">Todas</option>
          @for (s of status_list; track s) { <option [value]="s">{{ rotulo[s] }}</option> }
        </select>
      </div>
      <div>
        <label for="num">Número do pedido</label>
        <input id="num" [(ngModel)]="numero" (keyup.enter)="pagina = 0; carregar()" placeholder="P2026-000001" />
      </div>
      <div class="fixo"><button class="btn" type="button" (click)="pagina = 0; carregar()">Buscar</button></div>
    </div>

    @if (erro()) { <div class="alerta erro">{{ erro() }}</div> }
    @if (dados(); as d) {
      @if (d.conteudo.length === 0) {
        <div class="vazio">Nenhum pedido encontrado.</div>
      } @else {
        <div class="tabela-rolagem" style="margin-top:14px">
          <table>
            <thead><tr><th>Pedido</th><th>Data</th><th>Cliente</th><th>Itens</th><th class="num">Total</th><th>Situação</th></tr></thead>
            <tbody>
              @for (p of d.conteudo; track p.id) {
                <tr>
                  <td><a [routerLink]="['/admin/pedidos', p.id]">{{ p.numero }}</a></td>
                  <td>{{ p.criadoEm | date: 'dd/MM/yyyy HH:mm' }}</td>
                  <td>{{ p.clienteNome }}</td>
                  <td>{{ p.qtdItens }}</td>
                  <td class="num">{{ p.total | currency: 'BRL' }}</td>
                  <td><span [class]="'selo ' + classe(p.status)">{{ rotulo[p.status] }}</span></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="acoes" style="align-items:center">
          <button class="btn secundario pequeno" type="button" [disabled]="pagina === 0" (click)="pagina = pagina - 1; carregar()">Anterior</button>
          <span class="mudo">Página {{ d.pagina + 1 }} de {{ d.totalPaginas || 1 }} · {{ d.totalElementos }} pedido(s)</span>
          <button class="btn secundario pequeno" type="button" [disabled]="pagina + 1 >= d.totalPaginas" (click)="pagina = pagina + 1; carregar()">Próxima</button>
        </div>
      }
    }
  `,
})
export class AdminPedidosComponent implements OnInit {
  private api = inject(ApiService);
  dados = signal<Pagina<PedidoResumo> | null>(null);
  erro = signal('');
  rotulo = ROTULO_STATUS;
  classe = classeStatus;
  status_list = Object.keys(ROTULO_STATUS) as StatusPedido[];

  status: StatusPedido | '' = '';
  numero = '';
  pagina = 0;

  ngOnInit(): void {
    this.carregar();
  }

  carregar(): void {
    this.api.adminPedidos(this.status, this.numero.trim(), this.pagina).subscribe({
      next: (d) => { this.dados.set(d); this.erro.set(''); },
      error: (e) => this.erro.set(mensagemErro(e)),
    });
  }
}
