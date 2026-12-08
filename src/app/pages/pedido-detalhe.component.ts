import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { Pedido, ROTULO_AREA, ROTULO_STATUS } from '../core/models';
import { mensagemErro } from '../core/auth.interceptor';
import { classeStatus } from '../shared/util';
import { ArqImgComponent } from '../shared/arq-img.component';

@Component({
  selector: 'app-pedido-detalhe',
  standalone: true,
  imports: [RouterLink, CurrencyPipe, DatePipe, ArqImgComponent],
  template: `
    <p><a routerLink="/pedidos">← Meus pedidos</a></p>
    @if (erro()) { <div class="alerta erro" role="alert">{{ erro() }}</div> }
    @if (pedido(); as p) {
      <h1>Pedido {{ p.numero }} <span [class]="'selo ' + classe(p.status)">{{ rotulo[p.status] }}</span></h1>
      <p class="mudo">Feito em {{ p.criadoEm | date: 'dd/MM/yyyy HH:mm' }}
        @if (p.prazoPrometido) { · Prazo previsto: {{ p.prazoPrometido | date: 'dd/MM/yyyy' }} }
        @if (p.codigoRastreio) { · Rastreio: {{ p.codigoRastreio }} }</p>

      @if (p.status === 'AGUARDANDO_PAGAMENTO' || p.status === 'EXPIRADO') {
        <div class="alerta aviso">Entrada de 50% pendente.</div>
        <div class="acoes" style="margin-top:0">
          <a class="btn" [routerLink]="['/pagamento', p.id]">Pagar entrada via PIX</a>
          <button class="btn perigo" type="button" (click)="cancelar()">Cancelar pedido</button>
        </div>
      }
      @if (p.status === 'AGUARDANDO_SALDO') {
        <div class="alerta aviso">Produto pronto. Pague o saldo restante via PIX para liberar a entrega ou retirada.</div>
        <a class="btn" [routerLink]="['/pagamento', p.id]">Pagar saldo via PIX</a>
      }
      @if (p.status === 'ARTE_REPROVADA') {
        <div class="alerta erro">O lojista pediu um ajuste na arte. Corrija e reenvie para a produção seguir.</div>
      }

      <h2>Itens</h2>
      @for (i of p.itens; track i.id) {
        <div class="card">
          <strong>{{ i.quantidade }}× {{ i.produtoNome }}</strong>
          <span class="mudo"> · Tamanho {{ i.tamanho }} · {{ i.cor }} · {{ i.precoUnitario | currency: 'BRL' }} cada</span>
          @if (i.arte; as a) {
            <p>Arte versão {{ a.versao }}:
              @switch (a.status) {
                @case ('APROVADA') { <span class="selo ok">aprovada</span> }
                @case ('REPROVADA') { <span class="selo ruim">reprovada</span> }
                @case ('ENVIADA') { <span class="selo info">em análise</span> }
                @default { <span class="selo">rascunho</span> }
              }
            </p>
            @if (a.status === 'REPROVADA') {
              <div class="alerta erro">Motivo: {{ a.motivoReprovacao }}</div>
              <a class="btn pequeno" [routerLink]="['/editor', i.produtoId]" [queryParams]="{ arte: a.id }">Corrigir arte</a>
            }
            @if (a.lista.length) { <p class="mudo">Lista de nomes: {{ a.lista.length }} peça(s)</p> }
            <div class="grade" style="grid-template-columns:repeat(auto-fill,minmax(140px,1fr))">
              @for (f of previas(a.arquivos); track f.id) {
                <figure style="margin:0">
                  <app-arq-img [id]="f.id" [alt]="'Prévia ' + (f.area ? areas[f.area] : '')" />
                  <figcaption class="mudo">{{ f.area ? areas[f.area] : '' }}</figcaption>
                </figure>
              }
            </div>
          }
        </div>
      }
      <p class="total" style="text-align:right">Total: {{ p.total | currency: 'BRL' }}</p>
      <p class="mudo">{{ p.tipoEntrega === 'RETIRADA' ? 'Retirada na loja' : 'Entrega: ' + p.enderecoEntrega }}</p>

      <h2>Andamento</h2>
      <ul class="linha-tempo">
        @for (h of p.historico; track $index) {
          <li><strong>{{ rotulo[h.para] }}</strong> <span class="mudo">· {{ h.em | date: 'dd/MM/yyyy HH:mm' }}</span>
            @if (h.observacao) { <br /><span class="mudo">{{ h.observacao }}</span> }</li>
        }
      </ul>
    }
  `,
})
export class PedidoDetalheComponent implements OnInit {
  @Input() id!: string;
  private api = inject(ApiService);
  private router = inject(Router);

  pedido = signal<Pedido | null>(null);
  erro = signal('');
  rotulo = ROTULO_STATUS;
  areas = ROTULO_AREA;
  classe = classeStatus;

  ngOnInit(): void {
    this.api.pedido(Number(this.id)).subscribe({
      next: (p) => this.pedido.set(p),
      error: (e) => this.erro.set(mensagemErro(e, 'Pedido não encontrado.')),
    });
  }

  previas<T extends { tipo: string }>(arquivos: T[]): T[] {
    return arquivos.filter((a) => a.tipo === 'PREVIA');
  }

  cancelar(): void {
    if (!confirm('Cancelar este pedido?')) return;
    this.api.pedidoCancelar(Number(this.id)).subscribe({
      next: (p) => { this.pedido.set(p); this.router.navigateByUrl('/pedidos'); },
      error: (e) => this.erro.set(mensagemErro(e)),
    });
  }
}
