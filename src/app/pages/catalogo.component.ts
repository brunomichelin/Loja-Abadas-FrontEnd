import { Component, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { Categoria, Produto, ROTULO_CATEGORIA } from '../core/models';
import { mensagemErro } from '../core/auth.interceptor';

@Component({
  selector: 'app-catalogo',
  standalone: true,
  imports: [FormsModule, RouterLink, CurrencyPipe],
  template: `
    <h1>Catálogo</h1>
    <div class="card linha">
      <div>
        <label for="cat">Categoria</label>
        <select id="cat" [(ngModel)]="categoria" (ngModelChange)="carregar()">
          <option value="">Todas</option>
          <option value="ABADA">Abadá</option>
          <option value="CAMISA_FUTEBOL">Camisa de futebol</option>
        </select>
      </div>
      <div>
        <label for="busca">Buscar</label>
        <input id="busca" type="search" placeholder="Nome do produto" [(ngModel)]="busca" (ngModelChange)="carregar()" />
      </div>
      <div>
        <label for="ordem">Ordenar</label>
        <select id="ordem" [(ngModel)]="ordem" (ngModelChange)="carregar()">
          <option value="">Nome</option>
          <option value="preco">Menor preço</option>
          <option value="preco_desc">Maior preço</option>
        </select>
      </div>
    </div>

    @if (erro()) { <div class="alerta erro">{{ erro() }}</div> }

    @if (carregando()) {
      <p class="mudo">Carregando produtos…</p>
    } @else if (produtos().length === 0) {
      <div class="vazio">Nenhum produto encontrado.</div>
    } @else {
      <div class="grade" style="margin-top:16px">
        @for (p of produtos(); track p.id) {
          <a class="card produto-card" [routerLink]="['/produto', p.id]">
            <div class="foto">
              @if (p.imagemUrl) { <img [src]="p.imagemUrl" [alt]="p.nome" /> } @else { <span aria-hidden="true">{{ p.categoria === 'ABADA' ? '🎽' : '👕' }}</span> }
            </div>
            <div class="info">
              <strong>{{ p.nome }}</strong><br />
              <span class="mudo">{{ rotulo[p.categoria] }}@if (p.personalizavel) { · personalizável }</span><br />
              <span class="preco">a partir de {{ p.precoBase | currency: 'BRL' }}</span>
              @if (p.qtdMinima > 1) { <br /><span class="mudo">mínimo {{ p.qtdMinima }} peças</span> }
            </div>
          </a>
        }
      </div>
    }
  `,
})
export class CatalogoComponent implements OnInit {
  private api = inject(ApiService);
  produtos = signal<Produto[]>([]);
  carregando = signal(true);
  erro = signal('');
  rotulo = ROTULO_CATEGORIA;

  categoria: Categoria | '' = '';
  busca = '';
  ordem = '';
  private espera: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.buscar();
  }

  /** Espera o cliente parar de digitar antes de consultar. */
  carregar(): void {
    if (this.espera) clearTimeout(this.espera);
    this.espera = setTimeout(() => this.buscar(), 250);
  }

  private buscar(): void {
    this.carregando.set(true);
    this.api.produtos(this.categoria, this.busca.trim(), this.ordem).subscribe({
      next: (l) => { this.produtos.set(l); this.carregando.set(false); this.erro.set(''); },
      error: (e) => { this.erro.set(mensagemErro(e)); this.carregando.set(false); },
    });
  }
}
