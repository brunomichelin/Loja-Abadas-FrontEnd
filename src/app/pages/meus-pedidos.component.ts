import { Component, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { PedidoResumo, ROTULO_STATUS } from '../core/models';
import { mensagemErro } from '../core/auth.interceptor';
import { classeStatus } from '../shared/util';

@Component({
  selector: 'app-meus-pedidos',
  standalone: true,
  imports: [RouterLink, CurrencyPipe, DatePipe],
  template: `
    <h1>Meus pedidos</h1>
    @if (erro()) { <div class="alerta erro">{{ erro() }}</div> }
    @if (lista(); as l) {
      @if (l.length === 0) {
        <div class="vazio">Você ainda não fez nenhum pedido. <a routerLink="/">Ver o catálogo</a></div>
      } @else {
        <div class="tabela-rolagem">
          <table>
            <thead><tr><th>Pedido</th><th>Data</th><th>Itens</th><th class="num">Total</th><th>Situação</th><th></th></tr></thead>
            <tbody>
              @for (p of l; track p.id) {
                <tr>
                  <td><a [routerLink]="['/pedidos', p.id]">{{ p.numero }}</a></td>
                  <td>{{ p.criadoEm | date: 'dd/MM/yyyy HH:mm' }}</td>
                  <td>{{ p.qtdItens }}</td>
                  <td class="num">{{ p.total | currency: 'BRL' }}</td>
                  <td><span class="selo" [class]="'selo ' + classe(p.status)">{{ rotulo[p.status] }}</span></td>
                  <td>
                    @if (p.status === 'AGUARDANDO_PAGAMENTO' || p.status === 'AGUARDANDO_SALDO' || p.status === 'EXPIRADO') { <a [routerLink]="['/pagamento', p.id]">Pagar</a> }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    } @else if (!erro()) {
      <p class="mudo">Carregando…</p>
    }
  `,
})
export class MeusPedidosComponent implements OnInit {
  private api = inject(ApiService);
  lista = signal<PedidoResumo[] | null>(null);
  erro = signal('');
  rotulo = ROTULO_STATUS;
  classe = classeStatus;

  ngOnInit(): void {
    this.api.pedidos().subscribe({ next: (l) => this.lista.set(l), error: (e) => this.erro.set(mensagemErro(e)) });
  }
}
