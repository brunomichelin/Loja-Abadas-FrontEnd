import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Produto, ROTULO_AREA, ROTULO_CATEGORIA } from '../core/models';
import { mensagemErro } from '../core/auth.interceptor';

@Component({
  selector: 'app-produto',
  standalone: true,
  imports: [FormsModule, RouterLink, CurrencyPipe],
  template: `
    <p><a routerLink="/">← Voltar ao catálogo</a></p>
    @if (erro()) { <div class="alerta erro">{{ erro() }}</div> }
    @if (produto(); as p) {
      <div class="duas">
        <div class="card produto-card detalhe-produto">
          <div class="foto">
            @if (p.imagemUrl) { <img [src]="p.imagemUrl" [alt]="p.nome" /> } @else { <span aria-hidden="true" style="font-size:5rem">{{ p.categoria === 'ABADA' ? '🎽' : '👕' }}</span> }
          </div>
        </div>
        <div>
          <h1>{{ p.nome }}</h1>
          <p class="mudo">{{ rotulo[p.categoria] }}</p>
          <p>{{ p.descricao }}</p>
          <p class="preco" style="font-size:1.5rem">{{ preco() | currency: 'BRL' }}</p>

          <label for="tam">Tamanho</label>
          <select id="tam" [(ngModel)]="tamanho" (ngModelChange)="ajustarCor()">
            @for (t of tamanhos(); track t) { <option [value]="t">{{ t }}</option> }
          </select>

          <label for="cor">Cor</label>
          <select id="cor" [(ngModel)]="cor">
            @for (c of coresDoTamanho(); track c) { <option [value]="c">{{ c }}</option> }
          </select>

          <label for="qtd">Quantidade @if (p.qtdMinima > 1) { <span class="mudo">(mínimo {{ p.qtdMinima }})</span> }</label>
          <input id="qtd" type="number" [min]="p.qtdMinima" max="1000" [(ngModel)]="quantidade" />

          @if (p.personalizavel) {
            <div class="alerta info">Peça personalizável sob encomenda: você monta a arte (nome, número, imagem) no próximo passo. Prazo de produção: {{ p.prazoProducaoDias }} dias após a aprovação da arte.</div>
          }

          <div class="acoes">
            <button class="btn" type="button" (click)="comprar()" [disabled]="enviando()">
              {{ p.personalizavel ? 'Montar a arte' : 'Adicionar ao carrinho' }}
            </button>
          </div>
          @if (!auth.logado()) { <p class="mudo">Você precisará entrar na sua conta para comprar.</p> }

          @if (p.personalizavel && p.areas.length) {
            <h3>Áreas de estampa</h3>
            <ul class="mudo">
              @for (a of p.areas; track a.id) { <li>{{ areaRotulo[a.area] }}: {{ a.larguraCm }} × {{ a.alturaCm }} cm</li> }
            </ul>
          }
        </div>
      </div>
    }
  `,
})
export class ProdutoComponent implements OnInit {
  @Input() id!: string; // vem da rota (withComponentInputBinding)

  private api = inject(ApiService);
  private router = inject(Router);
  auth = inject(AuthService);

  produto = signal<Produto | null>(null);
  erro = signal('');
  enviando = signal(false);
  rotulo = ROTULO_CATEGORIA;
  areaRotulo = ROTULO_AREA;

  tamanho = '';
  cor = '';
  quantidade = 1;

  // métodos (e não computed): tamanho e cor são campos do formulário (ngModel), não signals
  tamanhos(): string[] {
    return [...new Set(this.produto()?.variacoes.map((v) => v.tamanho) ?? [])];
  }

  coresDoTamanho(): string[] {
    return this.produto()?.variacoes.filter((v) => v.tamanho === this.tamanho).map((v) => v.cor) ?? [];
  }

  /** Preço da variação escolhida (preço base + adicional). */
  preco(): number {
    const p = this.produto();
    const v = this.variacaoEscolhida();
    return p ? p.precoBase + (v?.precoAdicional ?? 0) : 0;
  }

  ngOnInit(): void {
    this.api.produto(Number(this.id)).subscribe({
      next: (p) => {
        this.produto.set(p);
        this.quantidade = p.qtdMinima;
        this.tamanho = p.variacoes[0]?.tamanho ?? '';
        this.ajustarCor();
      },
      error: (e) => this.erro.set(mensagemErro(e, 'Produto não encontrado.')),
    });
  }

  ajustarCor(): void {
    const cores = this.coresDoTamanho();
    if (!cores.includes(this.cor)) this.cor = cores[0] ?? '';
  }

  private variacaoEscolhida() {
    return this.produto()?.variacoes.find((v) => v.tamanho === this.tamanho && v.cor === this.cor);
  }

  comprar(): void {
    const p = this.produto();
    const v = this.variacaoEscolhida();
    if (!p || !v?.id) return;
    if (!Number.isInteger(this.quantidade) || this.quantidade < p.qtdMinima) {
      this.erro.set(`Quantidade mínima: ${p.qtdMinima}`);
      return;
    }
    this.erro.set('');
    if (p.personalizavel) {
      // o guard leva ao login se preciso e volta para cá (RF04)
      this.router.navigate(['/editor', p.id], { queryParams: { variacao: v.id, qtd: this.quantidade } });
      return;
    }
    if (!this.auth.logado()) {
      this.router.navigate(['/login'], { queryParams: { voltar: `/produto/${p.id}` } });
      return;
    }
    this.enviando.set(true);
    this.api.carrinhoAdd({ produtoId: p.id, variacaoId: v.id, quantidade: this.quantidade }).subscribe({
      next: () => this.router.navigateByUrl('/carrinho'),
      error: (e) => { this.erro.set(mensagemErro(e)); this.enviando.set(false); },
    });
  }
}
