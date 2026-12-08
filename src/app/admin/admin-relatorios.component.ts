import { Component, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { VendasLinha } from '../core/models';
import { mensagemErro } from '../core/auth.interceptor';
import { baixarBlob } from '../shared/util';

@Component({
  selector: 'app-admin-relatorios',
  standalone: true,
  imports: [FormsModule, CurrencyPipe],
  template: `
    <div class="card linha">
      <div><label for="de">De</label><input id="de" type="date" [(ngModel)]="de" /></div>
      <div><label for="ate">Até</label><input id="ate" type="date" [(ngModel)]="ate" /></div>
      <div class="fixo"><button class="btn" type="button" (click)="gerar()">Gerar relatório</button></div>
      <div class="fixo"><button class="btn secundario" type="button" (click)="csv()" [disabled]="!linhas()">Baixar CSV</button></div>
    </div>
    @if (erro()) { <div class="alerta erro">{{ erro() }}</div> }
    @if (linhas(); as l) {
      @if (l.length === 0) {
        <div class="vazio">Nenhuma venda paga no período.</div>
      } @else {
        <div class="tabela-rolagem" style="margin-top:14px">
          <table>
            <thead><tr><th>Produto</th><th class="num">Peças vendidas</th><th class="num">Total</th></tr></thead>
            <tbody>
              @for (r of l; track r.produto) { <tr><td>{{ r.produto }}</td><td class="num">{{ r.quantidade }}</td><td class="num">{{ r.total | currency: 'BRL' }}</td></tr> }
            </tbody>
            <tfoot><tr><th>Total do período</th><th class="num">{{ totalQtd() }}</th><th class="num">{{ totalValor() | currency: 'BRL' }}</th></tr></tfoot>
          </table>
        </div>
        <p class="mudo">Considera pedidos com pagamento confirmado (exclui cancelados, expirados e aguardando pagamento).</p>
      }
    }
  `,
})
export class AdminRelatoriosComponent implements OnInit {
  private api = inject(ApiService);
  de = '';
  ate = '';
  linhas = signal<VendasLinha[] | null>(null);
  erro = signal('');

  ngOnInit(): void {
    const hoje = new Date();
    const inicio = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    this.de = this.iso(inicio);
    this.ate = this.iso(hoje);
    this.gerar();
  }

  gerar(): void {
    if (!this.de || !this.ate || this.de > this.ate) { this.erro.set('Informe um período válido.'); return; }
    this.erro.set('');
    this.api.adminVendas(this.de, this.ate).subscribe({ next: (l) => this.linhas.set(l), error: (e) => this.erro.set(mensagemErro(e)) });
  }

  csv(): void {
    this.api.adminVendasCsv(this.de, this.ate).subscribe({ next: (b) => baixarBlob(b, `vendas_${this.de}_${this.ate}.csv`), error: (e) => this.erro.set(mensagemErro(e)) });
  }

  totalQtd(): number { return (this.linhas() ?? []).reduce((s, r) => s + r.quantidade, 0); }
  totalValor(): number { return (this.linhas() ?? []).reduce((s, r) => s + r.total, 0); }

  /** AAAA-MM-DD no fuso local (toISOString usaria UTC e poderia mudar o dia). */
  private iso(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}
