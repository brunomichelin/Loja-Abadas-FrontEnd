import { Component, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { Carrinho, TipoEntrega } from '../core/models';
import { mensagemErro } from '../core/auth.interceptor';
import { soDigitos } from '../shared/util';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [FormsModule, RouterLink, CurrencyPipe],
  template: `
    <h1>Finalizar pedido</h1>
    @if (erro()) { <div class="alerta erro" role="alert">{{ erro() }}</div> }
    @if (carrinho(); as c) {
      @if (c.itens.length === 0) {
        <div class="vazio">Seu carrinho está vazio. <a routerLink="/">Ver o catálogo</a></div>
      } @else {
        <div class="duas">
          <div>
            <div class="card">
              <h2 style="margin-top:0">Entrega</h2>
              <label class="check"><input type="radio" name="tipo" value="RETIRADA" [(ngModel)]="tipo" /> <span>Retirar na loja</span></label>
              <label class="check"><input type="radio" name="tipo" value="ENTREGA" [(ngModel)]="tipo" /> <span>Entrega (frete combinado com o lojista)</span></label>
              @if (tipo === 'ENTREGA') {
                <div class="linha">
                  <div><label for="cep">CEP</label><input id="cep" inputmode="numeric" maxlength="9" [(ngModel)]="cep" (blur)="buscarCep()" placeholder="00000-000" /></div>
                  <div style="flex:2 1 260px"><label for="rua">Rua</label><input id="rua" [(ngModel)]="rua" /></div>
                </div>
                <div class="linha">
                  <div class="fixo" style="width:110px"><label for="num">Número</label><input id="num" [(ngModel)]="numero" /></div>
                  <div><label for="comp">Complemento</label><input id="comp" [(ngModel)]="complemento" /></div>
                  <div><label for="bairro">Bairro</label><input id="bairro" [(ngModel)]="bairro" /></div>
                </div>
                <div class="linha">
                  <div style="flex:2 1 220px"><label for="cidade">Cidade</label><input id="cidade" [(ngModel)]="cidade" /></div>
                  <div class="fixo" style="width:80px"><label for="uf">UF</label><input id="uf" maxlength="2" [(ngModel)]="uf" /></div>
                </div>
              }
            </div>
            <div class="card">
              <h2 style="margin-top:0">Pagamento</h2>
              <p>Na próxima tela, pague <strong>50% do pedido via PIX</strong>. O saldo restante será pago quando o produto estiver pronto, antes da entrega ou retirada.</p>
            </div>
          </div>
          <div>
            <div class="card">
              <h2 style="margin-top:0">Resumo</h2>
              @for (i of c.itens; track i.id) {
                <p style="margin:6px 0">{{ i.quantidade }}× {{ i.produtoNome }} <span class="mudo">({{ i.tamanho }}, {{ i.cor }})</span><br />
                  <span class="mudo">{{ i.subtotal | currency: 'BRL' }}@if (i.arteId) { · arte personalizada }</span></p>
              }
              <p class="total">Total: {{ c.total | currency: 'BRL' }}</p>
              @if (temArte()) {
                <div class="alerta aviso">Peças personalizadas são produzidas sob encomenda. Depois que a produção começa, não há cancelamento nem troca por arte ou tamanho escolhidos, salvo defeito de fabricação.</div>
                <label class="check"><input type="checkbox" [(ngModel)]="ciente" /> <span>Estou ciente e de acordo.</span></label>
              }
              <button class="btn" type="button" style="width:100%" (click)="confirmar()" [disabled]="enviando() || (temArte() && !ciente)">Confirmar pedido e pagar entrada PIX</button>
            </div>
          </div>
        </div>
      }
    } @else if (!erro()) {
      <p class="mudo">Carregando…</p>
    }
  `,
})
export class CheckoutComponent implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);

  carrinho = signal<Carrinho | null>(null);
  erro = signal('');
  enviando = signal(false);

  tipo: TipoEntrega = 'RETIRADA';
  cep = ''; rua = ''; numero = ''; complemento = ''; bairro = ''; cidade = ''; uf = '';
  ciente = false;

  ngOnInit(): void {
    this.api.carrinho().subscribe({ next: (c) => this.carrinho.set(c), error: (e) => this.erro.set(mensagemErro(e)) });
  }

  temArte(): boolean {
    return !!this.carrinho()?.itens.some((i) => i.personalizavel);
  }

  /** RF06: preenche o endereço pelo CEP (ViaCEP). Se falhar, o cliente digita. */
  buscarCep(): void {
    const d = soDigitos(this.cep);
    if (d.length !== 8) return;
    this.cep = `${d.slice(0, 5)}-${d.slice(5)}`;
    fetch(`https://viacep.com.br/ws/${d}/json/`)
      .then((r) => r.json())
      .then((j) => {
        if (j.erro) return;
        this.rua = j.logradouro ?? this.rua;
        this.bairro = j.bairro ?? this.bairro;
        this.cidade = j.localidade ?? this.cidade;
        this.uf = j.uf ?? this.uf;
      })
      .catch(() => { /* sem internet para o ViaCEP: segue manual */ });
  }

  confirmar(): void {
    this.erro.set('');
    let endereco: string | null = null;
    if (this.tipo === 'ENTREGA') {
      if (!this.rua.trim() || !this.numero.trim() || !this.cidade.trim() || !this.uf.trim()) {
        this.erro.set('Preencha rua, número, cidade e UF para a entrega.');
        return;
      }
      endereco = `${this.rua.trim()}, ${this.numero.trim()}${this.complemento ? ' - ' + this.complemento.trim() : ''}, ${this.bairro.trim()}, ${this.cidade.trim()}/${this.uf.trim().toUpperCase()}, CEP ${this.cep}`;
    }
    this.enviando.set(true);
    this.api.pedidoCriar(this.tipo, endereco).subscribe({
      next: (p) => this.router.navigate(['/pagamento', p.id]),
      error: (e) => { this.erro.set(mensagemErro(e)); this.enviando.set(false); },
    });
  }
}
