import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { Area, AreaArte, Categoria, Produto, ROTULO_AREA, Variacao } from '../core/models';
import { mensagemErro } from '../core/auth.interceptor';

/** Cadastro de produto, variações e áreas imprimíveis com medidas em cm (RF60 a RF62). */
@Component({
  selector: 'app-admin-produto-form',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <p><a routerLink="/admin/produtos">← Produtos</a></p>
    <h2 style="margin-top:0">{{ id ? 'Editar produto' : 'Novo produto' }}</h2>
    @if (erro()) { <div class="alerta erro" role="alert">{{ erro() }}</div> }
    <form (ngSubmit)="salvar()">
      <div class="card">
        <label for="nome">Nome</label>
        <input id="nome" name="nome" required [(ngModel)]="nome" />
        <label for="desc">Descrição</label>
        <textarea id="desc" name="desc" rows="3" [(ngModel)]="descricao"></textarea>
        <div class="linha">
          <div><label for="cat">Categoria</label>
            <select id="cat" name="cat" [(ngModel)]="categoria">
              <option value="ABADA">Abadá</option><option value="CAMISA_FUTEBOL">Camisa de futebol</option>
            </select></div>
          <div><label for="preco">Preço base (R$)</label><input id="preco" name="preco" type="number" min="0.01" step="0.01" required [(ngModel)]="precoBase" /></div>
          <div><label for="min">Quantidade mínima</label><input id="min" name="min" type="number" min="1" [(ngModel)]="qtdMinima" /></div>
          <div><label for="prazo">Prazo de produção (dias)</label><input id="prazo" name="prazo" type="number" min="1" [(ngModel)]="prazo" /></div>
        </div>
        <label for="foto">Foto do produto</label>
        <input id="foto" name="foto" type="file" accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml" (change)="aoEscolherFoto($event)" />
        @if (previewFoto) {
          <img [src]="previewFoto" alt="Prévia da foto do produto"
            style="display:block;width:180px;height:135px;object-fit:cover;margin-top:10px;border-radius:8px;border:1px solid var(--borda)" />
        }
        <p class="mudo">PNG, JPG ou SVG, até 10 MB. A imagem será armazenada no banco de dados.</p>
        <label class="check"><input type="checkbox" name="pers" [(ngModel)]="personalizavel" /> <span>Produto personalizável (abre o editor de arte)</span></label>
        <label class="check"><input type="checkbox" name="ativo" [(ngModel)]="ativo" /> <span>Ativo no catálogo</span></label>
      </div>

      <div class="card">
        <h3 style="margin-top:0">Variações (tamanho e cor)</h3>
        <div class="tabela-rolagem">
          <table>
            <thead><tr><th>Tamanho</th><th>Cor</th><th>Cor da peça</th><th>SKU</th><th>Acréscimo (R$)</th><th></th></tr></thead>
            <tbody>
              @for (v of variacoes; track $index) {
                <tr>
                  <td><input [name]="'vt' + $index" [(ngModel)]="v.tamanho" required style="width:80px" aria-label="Tamanho" /></td>
                  <td><input [name]="'vc' + $index" [(ngModel)]="v.cor" required aria-label="Cor" /></td>
                  <td><input [name]="'vh' + $index" type="color" [ngModel]="v.corHex || '#ffffff'" (ngModelChange)="v.corHex = $event" style="width:60px;padding:2px" aria-label="Cor da peça" /></td>
                  <td><input [name]="'vs' + $index" [(ngModel)]="v.sku" aria-label="SKU" /></td>
                  <td><input [name]="'vp' + $index" type="number" min="0" step="0.01" [(ngModel)]="v.precoAdicional" style="width:100px" aria-label="Acréscimo" /></td>
                  <td><button type="button" class="link" (click)="variacoes.splice($index, 1)" aria-label="Remover variação">✕</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="acoes"><button type="button" class="btn secundario pequeno" (click)="novaVariacao()">+ Variação</button></div>
      </div>

      @if (personalizavel) {
        <div class="card">
          <h3 style="margin-top:0">Áreas de estampa (medidas reais em cm)</h3>
          <div class="tabela-rolagem">
            <table>
              <thead><tr><th>Área</th><th>Largura (cm)</th><th>Altura (cm)</th><th></th></tr></thead>
              <tbody>
                @for (a of areas; track $index) {
                  <tr>
                    <td><select [name]="'aa' + $index" [(ngModel)]="a.area" aria-label="Área">
                      @for (k of nomesAreas; track k) { <option [value]="k">{{ rotuloArea[k] }}</option> }
                    </select></td>
                    <td><input [name]="'al' + $index" type="number" min="1" step="0.5" [(ngModel)]="a.larguraCm" aria-label="Largura" /></td>
                    <td><input [name]="'ah' + $index" type="number" min="1" step="0.5" [(ngModel)]="a.alturaCm" aria-label="Altura" /></td>
                    <td><button type="button" class="link" (click)="areas.splice($index, 1)" aria-label="Remover área">✕</button></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="acoes"><button type="button" class="btn secundario pequeno" (click)="novaArea()">+ Área</button></div>
          <p class="mudo">Fontes e cores do editor são definidas em application.yml (app.editor).</p>
        </div>
      }

      <div class="acoes">
        <button class="btn" type="submit" [disabled]="enviando()">Salvar produto</button>
        <a class="btn secundario" routerLink="/admin/produtos">Cancelar</a>
      </div>
    </form>
  `,
})
export class AdminProdutoFormComponent implements OnInit {
  @Input() id?: string; // ausente em /admin/produtos/novo
  private api = inject(ApiService);
  private router = inject(Router);

  nome = ''; descricao = ''; categoria: Categoria = 'ABADA'; precoBase = 0; qtdMinima = 1; prazo = 10;
  imagemUrl = ''; personalizavel = true; ativo = true;
  fotoSelecionada: File | null = null;
  previewFoto = '';
  variacoes: Variacao[] = [];
  areas: Area[] = [];
  nomesAreas = Object.keys(ROTULO_AREA) as AreaArte[];
  rotuloArea = ROTULO_AREA;

  erro = signal('');
  enviando = signal(false);

  ngOnInit(): void {
    if (!this.id) {
      this.novaVariacao();
      this.areas = [{ area: 'FRENTE', larguraCm: 30, alturaCm: 40 }, { area: 'COSTAS', larguraCm: 30, alturaCm: 40 }];
      return;
    }
    this.api.adminProdutos().subscribe({
      next: (l) => {
        const p = l.find((x) => x.id === Number(this.id));
        if (!p) { this.erro.set('Produto não encontrado.'); return; }
        this.carregar(p);
      },
      error: (e) => this.erro.set(mensagemErro(e)),
    });
  }

  private carregar(p: Produto): void {
    this.nome = p.nome; this.descricao = p.descricao ?? ''; this.categoria = p.categoria; this.precoBase = p.precoBase;
    this.qtdMinima = p.qtdMinima; this.prazo = p.prazoProducaoDias; this.imagemUrl = p.imagemUrl ?? '';
    this.personalizavel = p.personalizavel; this.ativo = p.ativo;
    this.variacoes = p.variacoes.map((v) => ({ ...v }));
    this.areas = p.areas.map((a) => ({ ...a }));
    this.previewFoto = p.imagemUrl ?? '';
  }

  aoEscolherFoto(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const arquivo = input.files?.[0] ?? null;
    this.fotoSelecionada = arquivo;
    if (!arquivo) {
      return;
    }
    if (arquivo.size > 10 * 1024 * 1024) {
      this.erro.set('Imagem maior que 10 MB.');
      this.fotoSelecionada = null;
      input.value = '';
      return;
    }
    if (!['image/png', 'image/jpeg', 'image/svg+xml'].includes(arquivo.type)) {
      this.erro.set('Envie uma imagem PNG, JPG ou SVG.');
      this.fotoSelecionada = null;
      input.value = '';
      return;
    }
    this.erro.set('');
    if (this.previewFoto.startsWith('blob:')) URL.revokeObjectURL(this.previewFoto);
    this.previewFoto = URL.createObjectURL(arquivo);
  }

  novaVariacao(): void {
    this.variacoes.push({ tamanho: '', cor: '', corHex: '#ffffff', sku: '', precoAdicional: 0 });
  }

  novaArea(): void {
    this.areas.push({ area: 'FRENTE', larguraCm: 30, alturaCm: 40 });
  }

  salvar(): void {
    this.erro.set('');
    if (!this.variacoes.length || this.variacoes.some((v) => !v.tamanho.trim() || !v.cor.trim())) {
      this.erro.set('Informe tamanho e cor em todas as variações (ao menos uma).');
      return;
    }
    if (this.personalizavel && !this.areas.length) {
      this.erro.set('Produto personalizável precisa de ao menos uma área de estampa.');
      return;
    }
    const corpo = {
      nome: this.nome, descricao: this.descricao, categoria: this.categoria, precoBase: this.precoBase,
      personalizavel: this.personalizavel, qtdMinima: this.qtdMinima, prazoProducaoDias: this.prazo,
      imagemUrl: this.imagemUrl || null, ativo: this.ativo,
      variacoes: this.variacoes.map((v) => ({ ...v, precoAdicional: v.precoAdicional || 0 })),
      areas: this.personalizavel ? this.areas : [],
    };
    this.enviando.set(true);
    const req = this.id ? this.api.adminProdutoAtualizar(Number(this.id), corpo) : this.api.adminProdutoCriar(corpo);
    req.subscribe({
      next: (produto) => {
        if (!this.fotoSelecionada) {
          this.router.navigateByUrl('/admin/produtos');
          return;
        }
        this.api.adminProdutoFoto(produto.id, this.fotoSelecionada).subscribe({
          next: () => this.router.navigateByUrl('/admin/produtos'),
          error: (e) => { this.erro.set(mensagemErro(e)); this.enviando.set(false); },
        });
      },
      error: (e) => { this.erro.set(mensagemErro(e)); this.enviando.set(false); },
    });
  }
}
