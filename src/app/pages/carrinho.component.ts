import { Component, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { Carrinho } from '../core/models';
import { mensagemErro } from '../core/auth.interceptor';

@Component({
  selector: 'app-carrinho',
  standalone: true,
  imports: [FormsModule, RouterLink, CurrencyPipe],
  template: `
    <h1>Carrinho</h1>
    @if (erro()) { <div class="alerta erro" role="alert">{{ erro() }}</div> }
    @if (carrinho(); as c) {
      @if (c.itens.length === 0) {
        <div class="vazio">Seu carrinho está vazio. <a routerLink="/">Ver o catálogo</a></div>
      } @else {
        <div class="tabela-rolagem">
          <table>
            <thead><tr><th>Produto</th><th>Qtd</th><th class="num">Unitário</th><th class="num">Subtotal</th><th></th></tr></thead>
            <tbody>
              @for (i of c.itens; track i.id) {
                <tr>
                  <td>
                    <strong>{{ i.produtoNome }}</strong><br />
                    <span class="mudo">Tamanho {{ i.tamanho }} · {{ i.cor }}</span>
                    @if (i.arteId) {
                      <br />
                      <span class="selo info">Arte personalizada</span>
                      <a [routerLink]="['/editor', i.produtoId]" [queryParams]="{ arte: i.arteId, variacao: i.variacaoId }">Editar arte</a>
                    }
                  </td>
                  <td style="width:110px">
                    <input type="number" [min]="i.qtdMinima" max="1000" [ngModel]="i.quantidade" (change)="alterar(i.id, $any($event.target).value)" [attr.aria-label]="'Quantidade de ' + i.produtoNome" />
                  </td>
                  <td class="num">{{ i.precoUnitario | currency: 'BRL' }}</td>
                  <td class="num">{{ i.subtotal | currency: 'BRL' }}</td>
                  <td><button class="link" type="button" (click)="remover(i.id)">Remover</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <p class="total" style="text-align:right">Total: {{ c.total | currency: 'BRL' }}</p>
        <div class="acoes" style="justify-content:flex-end">
          <a class="btn secundario" routerLink="/">Continuar comprando</a>
          <a class="btn" routerLink="/checkout">Finalizar pedido</a>
        </div>
      }
    } @else if (!erro()) {
      <p class="mudo">Carregando…</p>
    }
  `,
})
export class CarrinhoComponent implements OnInit {
  private api = inject(ApiService);
  carrinho = signal<Carrinho | null>(null);
  erro = signal('');

  ngOnInit(): void {
    this.api.carrinho().subscribe({ next: (c) => this.carrinho.set(c), error: (e) => this.erro.set(mensagemErro(e)) });
  }

  alterar(id: number, valor: string): void {
    this.erro.set('');
    this.api.carrinhoQtd(id, Number(valor)).subscribe({
      next: (c) => this.carrinho.set(c),
      error: (e) => {
        this.erro.set(mensagemErro(e));
        this.api.carrinho().subscribe((c) => this.carrinho.set(c)); // volta ao valor válido
      },
    });
  }

  remover(id: number): void {
    this.api.carrinhoRemover(id).subscribe({ next: (c) => this.carrinho.set(c), error: (e) => this.erro.set(mensagemErro(e)) });
  }
}
