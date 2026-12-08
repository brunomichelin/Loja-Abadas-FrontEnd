import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ApiService } from '../core/api.service';
import { Divergencia } from '../core/models';
import { mensagemErro } from '../core/auth.interceptor';

const EXPLICACAO: Record<string, string> = {
  DIVERGENTE_VALOR: 'O valor pago é diferente do valor da cobrança. Confira no banco e, se preciso, devolva o valor.',
  DUPLICADO: 'Pagamento repetido para um pedido que já estava pago. Avalie a devolução ao cliente.',
  PARCELA_FORA_DA_ETAPA: 'O PIX foi pago fora da etapa atual do pedido. Confira a cobrança e trate qualquer valor recebido manualmente.',
  PEDIDO_CANCELADO: 'PIX recebido para um pedido cancelado. Devolva o valor ao cliente.',
  TXID_DESCONHECIDO: 'Aviso de pagamento sem cobrança correspondente. Verifique no PSP.',
};

@Component({
  selector: 'app-admin-divergencias',
  standalone: true,
  imports: [DatePipe],
  template: `
    <p class="mudo">Avisos de pagamento PIX que o sistema não conseguiu aplicar sozinho. Trate cada caso no seu banco ou PSP.</p>
    @if (erro()) { <div class="alerta erro">{{ erro() }}</div> }
    @if (lista(); as l) {
      @if (l.length === 0) {
        <div class="vazio">Nenhuma divergência. Tudo conciliado.</div>
      } @else {
        <div class="tabela-rolagem">
          <table>
            <thead><tr><th>Quando</th><th>Resultado</th><th>txid</th><th>endToEnd</th><th>O que fazer</th></tr></thead>
            <tbody>
              @for (d of l; track d.id) {
                <tr>
                  <td>{{ d.recebidoEm | date: 'dd/MM/yyyy HH:mm' }}</td>
                  <td><span class="selo aviso">{{ d.resultado }}</span></td>
                  <td style="word-break:break-all">{{ d.txid }}</td>
                  <td style="word-break:break-all">{{ d.endToEndId }}</td>
                  <td>{{ explicacao[d.resultado] ?? '' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    }
  `,
})
export class AdminDivergenciasComponent implements OnInit {
  private api = inject(ApiService);
  lista = signal<Divergencia[] | null>(null);
  erro = signal('');
  explicacao = EXPLICACAO;

  ngOnInit(): void {
    this.api.adminDivergencias().subscribe({ next: (l) => this.lista.set(l), error: (e) => this.erro.set(mensagemErro(e)) });
  }
}
