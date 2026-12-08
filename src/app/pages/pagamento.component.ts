import { Component, Input, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { toDataURL } from 'qrcode';
import { ApiService } from '../core/api.service';
import { Pedido, Pix, StatusPedido } from '../core/models';
import { mensagemErro } from '../core/auth.interceptor';

/** Tela do PIX (RF51 a RF54): QR Code, copia e cola, tempo restante e acompanhamento automático. */
@Component({
  selector: 'app-pagamento',
  standalone: true,
  imports: [RouterLink, CurrencyPipe],
  template: `
    <h1>Pagamento via PIX</h1>
    @if (erro()) { <div class="alerta erro" role="alert">{{ erro() }}</div> }
    @if (pedido(); as p) {
      <p class="mudo">Pedido {{ p.numero }} · {{ p.total | currency: 'BRL' }}</p>
      @if (p.status === 'AGUARDANDO_PAGAMENTO' || p.status === 'EXPIRADO') {
        <div class="alerta aviso">Esta é a entrada de 50% do pedido. O saldo será cobrado quando o produto estiver pronto.</div>
      } @else if (p.status === 'AGUARDANDO_SALDO') {
        <div class="alerta aviso">Produto pronto: esta cobrança é o saldo restante, necessário antes da entrega ou retirada.</div>
      }

      @if (confirmado()) {
        <div class="alerta ok" role="status">
          @if (parcelaSaldo) {
            <strong>Saldo confirmado!</strong> O pedido está totalmente pago e liberado para entrega ou retirada.
          } @else {
            <strong>Entrada confirmada!</strong> Recebemos 50% do pedido.
            @if (temArte()) { Agora o lojista vai revisar a arte da sua peça e iniciar a produção. }
          }
        </div>
        <div class="acoes">
          <a class="btn" [routerLink]="['/pedidos', p.id]">Acompanhar o pedido</a>
          <a class="btn secundario" routerLink="/">Voltar ao catálogo</a>
        </div>
      } @else if (p.status === 'CANCELADO') {
        <div class="alerta erro">Este pedido foi cancelado.</div>
        <a class="btn secundario" routerLink="/">Voltar ao catálogo</a>
      } @else {
        @if (pix(); as x) {
          @if (expirado()) {
            <div class="alerta aviso">O PIX expirou. Gere um novo código para pagar.</div>
            <button class="btn" type="button" (click)="gerar()" [disabled]="ocupado()">Gerar novo PIX</button>
          } @else {
            <div class="duas">
              <div class="card">
                @if (qr()) { <img class="qr" [src]="qr()" alt="QR Code do PIX" /> }
                <p style="text-align:center" class="mudo">Abra o app do seu banco e leia o QR Code.</p>
                <p style="text-align:center" class="mudo">{{ parcelaSaldo ? 'Saldo restante' : 'Entrada (50%)' }}</p>
                <p class="total" style="text-align:center">{{ x.valor | currency: 'BRL' }}</p>
                @if (chaveEstatica()) {
                  <p style="text-align:center">Chave PIX da loja: <strong>{{ chavePix() }}</strong></p>
                  <p class="mudo" style="text-align:center">Confira se o pedido ainda está aguardando pagamento. A confirmação é feita manualmente após a conferência do crédito.</p>
                } @else {
                  <p style="text-align:center">Expira em <strong>{{ restante() }}</strong></p>
                }
              </div>
              <div class="card">
                <h3 style="margin-top:0">PIX copia e cola</h3>
                <div class="pix-codigo" tabindex="0">{{ x.qrPayload }}</div>
                <div class="acoes">
                  <button class="btn" type="button" (click)="copiar(x.qrPayload)">{{ copiado() ? 'Copiado!' : 'Copiar código' }}</button>
                  <span class="mudo">Após o pagamento, aguarde a conferência da loja.</span>
                </div>
              </div>
            </div>
          }
        } @else {
          <p class="mudo">Gerando o PIX…</p>
        }
        <p><a [routerLink]="['/pedidos', p.id]">Ver detalhes do pedido</a></p>
      }
    }
  `,
})
export class PagamentoComponent implements OnInit, OnDestroy {
  @Input() id!: string;
  private api = inject(ApiService);

  pedido = signal<Pedido | null>(null);
  pix = signal<Pix | null>(null);
  qr = signal('');
  erro = signal('');
  ocupado = signal(false);
  copiado = signal(false);
  chaveEstatica = signal(false);
  chavePix = signal('');
  restante = signal('--:--');
  expirado = signal(false);
  confirmado = signal(false);
  parcelaSaldo = false;

  private timer: ReturnType<typeof setInterval> | null = null;
  private poll: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    this.api.configPix().subscribe({
      next: (c) => { this.chaveEstatica.set(c.chaveEstatica); this.chavePix.set(c.chavePix); },
      error: (e) => this.erro.set(mensagemErro(e, 'Não foi possível carregar a configuração do PIX.')),
    });
    this.api.pedido(Number(this.id)).subscribe({
      next: (p) => {
        this.pedido.set(p);
        this.parcelaSaldo = p.status === 'AGUARDANDO_SALDO' || p.status === 'PRONTO'
          || p.status === 'ENVIADO' || p.status === 'ENTREGUE';
        this.verificarConfirmado(p.status);
        if (this.confirmado() || p.status === 'CANCELADO') return;
        // Sempre valida no servidor para substituir códigos antigos que possam ser de teste.
        this.gerar();
        this.iniciarRotinas();
      },
      error: (e) => this.erro.set(mensagemErro(e, 'Pedido não encontrado.')),
    });
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    if (this.poll) clearInterval(this.poll);
  }

  temArte(): boolean {
    return !!this.pedido()?.itens.some((i) => i.arte);
  }

  gerar(): void {
    this.ocupado.set(true);
    this.erro.set('');
    this.api.pixGerar(Number(this.id)).subscribe({
      next: (x) => { this.aplicarPix(x); this.ocupado.set(false); },
      error: (e) => { this.erro.set(mensagemErro(e)); this.ocupado.set(false); },
    });
  }

  copiar(codigo: string): void {
    navigator.clipboard?.writeText(codigo).then(() => {
      this.copiado.set(true);
      setTimeout(() => this.copiado.set(false), 2500);
    }).catch(() => this.erro.set('Não foi possível copiar. Selecione o código e copie manualmente.'));
  }

  // ----------------------------------------------------------------

  private aplicarPix(x: Pix | null): void {
    this.pix.set(x);
    this.expirado.set(false);
    this.qr.set('');
    if (!x) return;
    toDataURL(x.qrPayload, { width: 480, margin: 1, errorCorrectionLevel: 'M' })
      .then((u) => this.qr.set(u))
      .catch(() => this.erro.set('Não foi possível desenhar o QR Code. Use o código copia e cola.'));
    this.atualizarRestante();
  }

  private iniciarRotinas(): void {
    this.timer = setInterval(() => this.atualizarRestante(), 1000);
    // RF54: consulta o status a cada 4 segundos
    this.poll = setInterval(() => {
      if (this.confirmado()) return;
      this.api.pedidoStatus(Number(this.id)).subscribe({
        next: (s) => {
          this.verificarConfirmado(s.status);
          if (s.status === 'EXPIRADO') this.expirado.set(true);
        },
        error: () => { /* falha momentânea: tenta no próximo ciclo */ },
      });
    }, 4000);
  }

  private atualizarRestante(): void {
    const x = this.pix();
    if (!x || this.confirmado()) return;
    if (this.chaveEstatica()) {
      this.restante.set('Aguardando confirmação manual');
      return;
    }
    const ms = new Date(x.expiraEm).getTime() - Date.now();
    if (ms <= 0) {
      this.restante.set('00:00');
      this.expirado.set(true);
      return;
    }
    const s = Math.floor(ms / 1000);
    this.restante.set(`${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`);
  }

  private verificarConfirmado(s: StatusPedido): void {
    const pagos: StatusPedido[] = ['PAGO', 'ARTE_EM_ANALISE', 'ARTE_REPROVADA', 'EM_PRODUCAO', 'PRONTO', 'ENVIADO', 'ENTREGUE'];
    if (pagos.includes(s)) {
      this.confirmado.set(true);
      if (this.poll) clearInterval(this.poll);
      if (this.timer) clearInterval(this.timer);
    }
  }
}
