import { Component, ElementRef, Input, OnInit, ViewChild, inject, signal } from '@angular/core';
import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom, forkJoin } from 'rxjs';
import { ApiService } from '../core/api.service';
import { mensagemErro } from '../core/auth.interceptor';
import {
  Arte, ArteJson, AreaArte, EditorConfig, ElementoArte, ListaNome, Produto, ROTULO_AREA,
  Variacao,
} from '../core/models';

const MAX_BYTES = 10 * 1024 * 1024;
const TIPOS_OK = ['image/png', 'image/jpeg', 'image/svg+xml', 'application/pdf'];

/**
 * Editor de arte (RF30 a RF43): o cliente monta a arte sobre a área imprimível da peça.
 * Todas as medidas dos elementos ficam em centímetros; o canvas usa cfg.pxPorCm px por cm.
 */
@Component({
  selector: 'app-editor',
  standalone: true,
  imports: [FormsModule, RouterLink, CurrencyPipe, DecimalPipe],
  template: `
    <p><a [routerLink]="produto ? ['/produto', produto.id] : '/'">← Voltar ao produto</a></p>
    <h1>Montar arte@if (produto) { — {{ produto.nome }} }</h1>

    @if (erro()) { <div class="alerta erro" role="alert">{{ erro() }}</div> }
    @if (aviso()) { <div class="alerta aviso" role="status">{{ aviso() }}</div> }
    @if (arte?.status === 'REPROVADA') {
      <div class="alerta erro">A arte foi reprovada pelo lojista. Motivo: <strong>{{ arte?.motivoReprovacao }}</strong>. Ajuste e reenvie.</div>
    }
    @if (somenteLeitura) {
      <div class="alerta info">Esta arte já foi enviada para produção e não pode mais ser editada. Para alterar, fale com o lojista.</div>
    }

    @if (produto && cfg) {
      <div class="editor">
        <div class="editor-arte">
          <div class="tela-editor">
            @if ((!arte || arte.status === 'RASCUNHO') && variacoesTecido().length > 0) {
              <label for="cor-tecido">Cor do tecido para produção</label>
              <select id="cor-tecido" [ngModel]="variacaoId" (ngModelChange)="mudarCorTecido($event)" [disabled]="somenteLeitura">
                @for (v of variacoesTecido(); track v.id) { <option [ngValue]="v.id">{{ v.cor }}</option> }
              </select>
            }
            <div class="abas" role="tablist" aria-label="Áreas da peça">
              @for (a of produto.areas; track a.id) {
                <button type="button" role="tab" [class.ativo]="a.area === area" [attr.aria-selected]="a.area === area" (click)="trocarArea(a.area)">
                  {{ rotuloArea[a.area] }} ({{ a.larguraCm }}×{{ a.alturaCm }} cm)
                </button>
              }
            </div>
            <canvas #tela tabindex="0" aria-label="Área de montagem da arte. Use as setas para mover o item selecionado."
              (pointerdown)="aoPressionar($event)" (pointermove)="aoMover($event)" (pointerup)="aoSoltar($event)"
              (pointercancel)="aoSoltar($event)" (keydown)="aoTeclar($event)"></canvas>
            <span class="mudo">A linha tracejada marca o limite da estampa. Arraste os itens para posicioná-los.</span>
          </div>

          <div class="card">
            <h3 style="margin-top:0">Lista de nomes e números</h3>
            <p class="mudo">Para camisas de time ou lote de abadás: cada linha gera uma peça com a mesma arte, trocando nome e número.</p>
            <label for="colar">Colar da planilha (nome, número, tamanho — uma linha por peça)</label>
            <textarea id="colar" rows="3" [(ngModel)]="textoColado" placeholder="Silva, 10, M" [disabled]="somenteLeitura"></textarea>
            <div class="acoes" style="margin-top:8px">
              <button type="button" class="btn secundario pequeno" (click)="importarLista()" [disabled]="somenteLeitura">Importar linhas</button>
              <button type="button" class="btn secundario pequeno" (click)="novaLinha()" [disabled]="somenteLeitura">+ Linha</button>
              @if (lista.length) { <button type="button" class="btn secundario pequeno" (click)="lista = []; linhaPrevia = 0; redesenhar()" [disabled]="somenteLeitura">Limpar</button> }
            </div>
            @if (lista.length) {
              <div class="tabela-rolagem" style="max-height:240px;overflow:auto;margin-top:10px">
                <table>
                  <thead><tr><th>#</th><th>Nome</th><th>Nº</th><th>Tam.</th><th></th></tr></thead>
                  <tbody>
                    @for (l of lista; track $index) {
                      <tr [style.background]="$index === linhaPrevia ? '#eaf6f0' : ''">
                        <td><button type="button" class="link" (click)="linhaPrevia = $index; redesenhar()" [attr.aria-label]="'Ver prévia da linha ' + ($index + 1)">{{ $index + 1 }}</button></td>
                        <td><input [(ngModel)]="l.nome" (ngModelChange)="redesenhar()" maxlength="60" aria-label="Nome" [disabled]="somenteLeitura" /></td>
                        <td><input [(ngModel)]="l.numero" (ngModelChange)="redesenhar()" maxlength="3" style="width:64px" aria-label="Número" [disabled]="somenteLeitura" /></td>
                        <td><input [(ngModel)]="l.tamanho" maxlength="10" style="width:64px" aria-label="Tamanho" [disabled]="somenteLeitura" /></td>
                        <td><button type="button" class="link" (click)="removerLinha($index)" [disabled]="somenteLeitura" aria-label="Remover linha">✕</button></td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              <p class="mudo">{{ lista.length }} peça(s). A prévia mostra a linha {{ linhaPrevia + 1 }}.</p>
            }
          </div>
        </div>

        <div>
          <div class="card">
            <h3 style="margin-top:0">Adicionar</h3>
            <div class="acoes" style="margin-top:0">
              <button type="button" class="btn secundario pequeno" (click)="adicionarTexto('texto')" [disabled]="somenteLeitura">+ Texto</button>
              <button type="button" class="btn secundario pequeno" (click)="adicionarTexto('numero')" [disabled]="somenteLeitura">+ Número</button>
              <label class="btn secundario pequeno" style="margin:0;font-weight:400" [style.opacity]="somenteLeitura ? .5 : 1">
                + Imagem
                <input type="file" accept=".png,.jpg,.jpeg,.svg,.pdf" hidden (change)="aoEscolherArquivo($event)" [disabled]="somenteLeitura" />
              </label>
            </div>
            <p class="mudo">Imagens: PNG, JPG, SVG ou PDF, até 10 MB. Para boa qualidade use 150 dpi ou mais no tamanho impresso.</p>
          </div>

          @if (sel; as e) {
            <div class="card">
              <h3 style="margin-top:0">{{ e.tipo === 'imagem' ? 'Imagem' : e.tipo === 'numero' ? 'Número' : 'Texto' }} selecionado</h3>
              @if (e.tipo !== 'imagem') {
                @if (!e.variavel) {
                  <label for="conteudo">{{ e.tipo === 'numero' ? 'Número (até 3 dígitos)' : 'Texto (até ' + cfg.maxCaracteresTexto + ' caracteres)' }}</label>
                  <input id="conteudo" [ngModel]="e.conteudo" (ngModelChange)="mudarConteudo(e, $event)" [maxLength]="e.tipo === 'numero' ? 5 : cfg.maxCaracteresTexto" [attr.inputmode]="e.tipo === 'numero' && e.conteudo !== '{NUM}' ? 'numeric' : 'text'" [disabled]="somenteLeitura" />
                  <p class="mudo">Use <code>{{ '{NOME}' }}</code> e/ou <code>{{ '{NUM}' }}</code> no texto para o produtor substituir pelos dados da lista ao exportar cada peça. Ex.: <code>{{ '{NOME}' }} · {{ '{NUM}' }}</code>.</p>
                }
                <label for="fonte">Fonte</label>
                <select id="fonte" [ngModel]="e.fonte" (ngModelChange)="e.fonte = $event; alterou(e)" [disabled]="somenteLeitura">
                  @for (f of cfg.fontes; track f) { <option [value]="f">{{ f }}</option> }
                </select>
                <label for="cor-texto">Cor do texto ou número (RGB)</label>
                <div class="linha">
                  <input id="cor-texto" type="color" [ngModel]="e.cor" (ngModelChange)="e.cor = $event; alterou(e)"
                    [disabled]="somenteLeitura" aria-label="Escolher qualquer cor RGB para o texto ou número" />
                  <span class="mudo">{{ e.cor }}</span>
                </div>
              }
              <label for="tam">{{ e.tipo === 'imagem' ? 'Largura' : 'Altura da letra' }}: {{ e.tamanhoCm | number: '1.0-1' }} cm</label>
              <input id="tam" type="range" min="1" [max]="limiteTamanho()" step="0.5" [ngModel]="e.tamanhoCm" (ngModelChange)="e.tamanhoCm = +$event; alterou(e)" [disabled]="somenteLeitura" />
              <label for="rot">Rotação: {{ e.rotacao }}°</label>
              <input id="rot" type="range" min="-180" max="180" step="5" [ngModel]="e.rotacao" (ngModelChange)="e.rotacao = +$event; alterou(e)" [disabled]="somenteLeitura" />
              @if (avisoDpi(e); as d) { <div class="alerta aviso">{{ d }}</div> }
              <div class="acoes">
                <button type="button" class="btn perigo pequeno" (click)="remover(e)" [disabled]="somenteLeitura">Remover item</button>
              </div>
            </div>
          }

          <div class="card">
            <h3 style="margin-top:0">Observação da arte</h3>
            <label for="observacao">Alterações desejadas de fonte, tamanho do texto ou posicionamento</label>
            <textarea id="observacao" rows="4" maxlength="2000" [(ngModel)]="observacao"
              placeholder="Ex.: aumentar o nome 2 cm, usar a fonte Impact e centralizar o número"
              [disabled]="somenteLeitura"></textarea>
          </div>

          <div class="card">
            @if (!somenteLeitura) {
              @if (lista.length) {
                <p><strong>Quantidade: {{ lista.length }}</strong> <span class="mudo">(uma peça por linha da lista)</span></p>
              } @else if (!noCarrinho && arte?.status !== 'REPROVADA') {
                <label for="qtd">Quantidade @if (produto.qtdMinima > 1) { <span class="mudo">(mínimo {{ produto.qtdMinima }})</span> }</label>
                <input id="qtd" type="number" [min]="produto.qtdMinima" max="1000" [(ngModel)]="quantidade" />
              }
              @if (precoUnitario(); as pu) { <p class="mudo">Preço por peça: {{ pu | currency: 'BRL' }}</p> }
              <label class="check">
                <input type="checkbox" [(ngModel)]="confirmou" />
                <span>Conferi nomes, números e escrita. A produção seguirá exatamente esta arte.</span>
              </label>
              <div class="acoes">
                <button type="button" class="btn" (click)="concluir()" [disabled]="salvando() || !confirmou">
                  {{ arte?.status === 'REPROVADA' ? 'Reenviar para análise' : noCarrinho ? 'Salvar arte' : 'Adicionar ao carrinho' }}
                </button>
                <button type="button" class="btn secundario" (click)="salvarRascunho()" [disabled]="salvando()">Salvar rascunho</button>
              </div>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class EditorComponent implements OnInit {
  @Input() produtoId!: string;
  @Input() variacao?: string;
  @Input() qtd?: string;
  /** query param ?arte=ID (edição de uma arte existente) */
  @Input('arte') set arteParam(v: string | undefined) { this.arteIdParam = v ? Number(v) : null; }

  private api = inject(ApiService);
  private router = inject(Router);

  @ViewChild('tela') set telaRef(r: ElementRef<HTMLCanvasElement> | undefined) {
    this.canvas = r?.nativeElement ?? null;
    if (this.canvas) setTimeout(() => this.redesenhar());
  }

  private canvas: HTMLCanvasElement | null = null;
  private arteIdParam: number | null = null;

  produto: Produto | null = null;
  cfg: EditorConfig | null = null;
  arte: Arte | null = null;
  rotuloArea = ROTULO_AREA;

  area: AreaArte = 'COSTAS';
  elementos: ElementoArte[] = [];
  sel: ElementoArte | null = null;
  lista: ListaNome[] = [];
  linhaPrevia = 0;
  textoColado = '';
  observacao = '';
  quantidade = 1;
  confirmou = false;
  variacaoId: number | null = null;
  corPeca = '#FFFFFF';

  erro = signal('');
  aviso = signal('');
  salvando = signal(false);

  private imagens = new Map<string, HTMLImageElement>();
  private pendentes = new Map<string, File>();
  private conhecidos = new Set<number>();
  private arrasto: { dx: number; dy: number } | null = null;

  get noCarrinho(): boolean { return this.arte !== null && this.arte.status !== 'REPROVADA'; }
  get somenteLeitura(): boolean { return !!this.arte?.congelada; }

  ngOnInit(): void {
    const pid = Number(this.produtoId);
    forkJoin({ produto: this.api.produto(pid), cfg: this.api.configEditor() }).subscribe({
      next: async ({ produto, cfg }) => {
        if (!produto.personalizavel || !produto.areas.length) {
          this.erro.set('Este produto não é personalizável.');
          return;
        }
        this.cfg = cfg;
        this.produto = produto;
        this.quantidade = Math.max(produto.qtdMinima, Number(this.qtd) || produto.qtdMinima);
        this.variacaoId = Number(this.variacao) || null;
        this.area = produto.areas.find((a) => a.area === 'COSTAS')?.area ?? produto.areas[0].area;
        if (this.arteIdParam) await this.carregarArte(this.arteIdParam);
        this.definirCorPeca();
        setTimeout(() => this.redesenhar());
      },
      error: (e) => this.erro.set(mensagemErro(e, 'Produto não encontrado.')),
    });
  }

  private async carregarArte(id: number): Promise<void> {
    try {
      const arte = await firstValueFrom(this.api.arte(id));
      this.arte = arte;
      this.observacao = arte.observacao ?? '';
      const json = JSON.parse(arte.jsonElementos) as ArteJson;
      this.elementos = json.elementos ?? [];
      this.variacaoId = json.variacaoId ?? this.variacaoId;
      this.lista = arte.lista.map((l) => ({ ...l }));
      arte.arquivos.filter((a) => a.tipo === 'ORIGINAL').forEach((a) => this.conhecidos.add(a.id));
      for (const el of this.elementos.filter((x) => x.tipo === 'imagem' && x.arquivoId)) {
        try {
          const blob = await firstValueFrom(this.api.arquivoBlob(el.arquivoId as number));
          await this.carregarImagem(el.id, blob);
        } catch { /* PDF ou arquivo indisponível: aparece como marcador */ }
      }
    } catch (e) {
      this.erro.set(mensagemErro(e, 'Não foi possível abrir a arte.'));
    }
  }

  private definirCorPeca(): void {
    const v = this.produto?.variacoes.find((x) => x.id === this.variacaoId);
    this.corPeca = v?.corHex || '#FFFFFF';
  }

  variacoesTecido(): Variacao[] {
    const variacoes = this.produto?.variacoes ?? [];
    const tamanho = variacoes.find((v) => v.id === this.variacaoId)?.tamanho;
    return tamanho ? variacoes.filter((v) => v.tamanho === tamanho) : [];
  }

  mudarCorTecido(id: number | null): void {
    const variacao = this.produto?.variacoes.find((v) => v.id === id);
    if (!variacao?.id) return;
    this.variacaoId = variacao.id;
    this.definirCorPeca();
    this.redesenhar();
  }

  // ---------------------------------------------------------------- áreas e elementos

  trocarArea(a: AreaArte): void {
    this.area = a;
    this.sel = null;
    this.redesenhar();
  }

  adicionarTexto(tipo: 'texto' | 'numero'): void {
    if (!this.cfg) return;
    const d = this.dimensao();
    const el: ElementoArte = {
      id: this.novoId(), tipo, area: this.area, conteudo: tipo === 'numero' ? '10' : 'NOME',
      variavel: null, fonte: this.cfg.fontes[0] ?? 'Arial', cor: this.corContraste(),
      tamanhoCm: tipo === 'numero' ? Math.min(12, d.larguraCm * 0.4) : Math.min(4, d.larguraCm * 0.15),
      xCm: d.larguraCm / 2, yCm: d.alturaCm / 2, rotacao: 0,
    };
    this.elementos.push(el);
    this.sel = el;
    this.alterou(el);
  }

  async aoEscolherArquivo(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const arq = input.files?.[0];
    input.value = '';
    if (!arq) return;
    this.erro.set('');
    if (!TIPOS_OK.includes(arq.type)) { this.erro.set('Formato não permitido. Envie PNG, JPG, SVG ou PDF.'); return; }
    if (arq.size > MAX_BYTES) { this.erro.set('O arquivo tem mais de 10 MB.'); return; }
    const d = this.dimensao();
    const el: ElementoArte = {
      id: this.novoId(), tipo: 'imagem', area: this.area, conteudo: arq.name.slice(0, 100), variavel: null,
      fonte: '', cor: '', tamanhoCm: Math.min(10, d.larguraCm * 0.5), xCm: d.larguraCm / 2, yCm: d.alturaCm / 2, rotacao: 0,
    };
    if (arq.type !== 'application/pdf') {
      try { await this.carregarImagem(el.id, arq); } catch { this.erro.set('Não foi possível ler a imagem.'); return; }
    }
    this.pendentes.set(el.id, arq);
    this.elementos.push(el);
    this.sel = el;
    this.alterou(el);
  }

  private carregarImagem(id: string, blob: Blob): Promise<void> {
    return new Promise((ok, falha) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => { this.imagens.set(id, img); ok(); };
      img.onerror = () => { URL.revokeObjectURL(url); falha(new Error('imagem')); };
      img.src = url;
    });
  }

  mudarConteudo(e: ElementoArte, v: string): void {
    e.conteudo = e.tipo === 'numero'
      ? v === '{NUM}' ? v : v.replace(/\D/g, '').slice(0, 3)
      : v.slice(0, this.cfg?.maxCaracteresTexto ?? 20);
    this.alterou(e);
  }

  mudarVariavel(e: ElementoArte, v: string): void {
    e.variavel = v === 'nome' || v === 'numero' ? v : null;
    this.alterou(e);
  }

  remover(e: ElementoArte): void {
    this.elementos = this.elementos.filter((x) => x !== e);
    this.imagens.delete(e.id);
    this.pendentes.delete(e.id);
    this.sel = null;
    this.redesenhar();
  }

  /** Mantém o elemento dentro da área imprimível (RF32) e redesenha. */
  alterou(e: ElementoArte): void {
    this.ajustarDentro(e);
    this.redesenhar();
  }

  limiteTamanho(): number {
    const d = this.dimensao();
    return Math.floor(Math.max(d.larguraCm, d.alturaCm));
  }

  avisoDpi(e: ElementoArte): string {
    const img = this.imagens.get(e.id);
    const arq = this.pendentes.get(e.id);
    if (e.tipo !== 'imagem' || !img || (arq && arq.type === 'image/svg+xml') || !this.cfg) return '';
    const dpi = Math.round(img.naturalWidth / (e.tamanhoCm / 2.54));
    return dpi < this.cfg.dpiMinimo
      ? `Resolução baixa para este tamanho (${dpi} dpi; o ideal é ${this.cfg.dpiMinimo} dpi ou mais). A estampa pode ficar borrada. Diminua a imagem ou envie uma de maior qualidade.`
      : '';
  }

  precoUnitario(): number {
    const v = this.produto?.variacoes.find((x) => x.id === this.variacaoId);
    return this.produto ? this.produto.precoBase + (v?.precoAdicional ?? 0) : 0;
  }

  // ---------------------------------------------------------------- lista de nomes (RF36)

  novaLinha(): void {
    if (this.lista.length >= 500) { this.erro.set('A lista aceita até 500 linhas.'); return; }
    this.lista.push({ nome: '', numero: '', tamanho: '' });
  }

  removerLinha(i: number): void {
    this.lista.splice(i, 1);
    if (this.linhaPrevia >= this.lista.length) this.linhaPrevia = Math.max(0, this.lista.length - 1);
    this.redesenhar();
  }

  importarLista(): void {
    const linhas = this.textoColado.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const novas: ListaNome[] = linhas.map((l) => {
      const c = l.split(/,|\t|;/).map((x) => x.trim());
      return { nome: (c[0] ?? '').slice(0, 60), numero: (c[1] ?? '').replace(/\D/g, '').slice(0, 3), tamanho: (c[2] ?? '').slice(0, 10) };
    });
    if (this.lista.length + novas.length > 500) { this.erro.set('A lista aceita até 500 linhas.'); return; }
    this.lista.push(...novas);
    this.textoColado = '';
    this.erro.set('');
    this.redesenhar();
  }

  // ---------------------------------------------------------------- desenho

  private dimensao(): { larguraCm: number; alturaCm: number } {
    const a = this.produto?.areas.find((x) => x.area === this.area);
    return { larguraCm: a?.larguraCm ?? 30, alturaCm: a?.alturaCm ?? 40 };
  }

  private px(): number { return this.cfg?.pxPorCm ?? 10; }

  redesenhar(): void {
    const c = this.canvas;
    if (!c || !this.cfg) return;
    const d = this.dimensao();
    const W = Math.round(d.larguraCm * this.px());
    const H = Math.round(d.alturaCm * this.px());
    if (c.width !== W) c.width = W;
    if (c.height !== H) c.height = H;
    const ctx = c.getContext('2d');
    if (ctx) this.desenharArea(ctx, this.area, W, H, true);
  }

  private desenharArea(ctx: CanvasRenderingContext2D, area: AreaArte, W: number, H: number, guias: boolean): void {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = this.corPeca;
    ctx.fillRect(0, 0, W, H);
    if (guias) {
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = this.contraste(this.corPeca) ? '#00000088' : '#ffffffaa';
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, W - 1, H - 1);
      ctx.restore();
    }
    for (const el of this.elementos.filter((x) => x.area === area)) {
      const { w, h } = this.caixa(ctx, el);
      ctx.save();
      ctx.translate(el.xCm * this.px(), el.yCm * this.px());
      ctx.rotate((el.rotacao * Math.PI) / 180);
      if (el.tipo === 'imagem') {
        const img = this.imagens.get(el.id);
        if (img) {
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        } else {
          ctx.fillStyle = '#ffffffcc';
          ctx.fillRect(-w / 2, -h / 2, w, h);
          ctx.strokeStyle = '#555';
          ctx.strokeRect(-w / 2, -h / 2, w, h);
          ctx.fillStyle = '#333';
          ctx.font = '12px Arial';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(el.conteudo.toLowerCase().endsWith('.pdf') ? 'PDF' : 'Imagem', 0, 0);
        }
      } else {
        ctx.font = this.fonteCss(el);
        ctx.fillStyle = el.cor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.textoDe(el), 0, 0);
      }
      if (guias && el === this.sel) {
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = '#1558b0';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4);
      }
      ctx.restore();
    }
  }

  private fonteCss(el: ElementoArte): string {
    return `${Math.max(4, el.tamanhoCm * this.px())}px "${el.fonte}", sans-serif`;
  }

  /** Texto exibido: o fixo ou o da linha da lista escolhida para a prévia. */
  private textoDe(el: ElementoArte): string {
    if (el.variavel && this.lista.length) {
      const l = this.lista[Math.min(this.linhaPrevia, this.lista.length - 1)];
      const v = el.variavel === 'nome' ? l.nome : l.numero;
      return v || (el.variavel === 'nome' ? 'NOME' : '00');
    }
    const linha = this.lista[this.linhaPrevia];
    return (el.conteudo || (el.tipo === 'numero' ? '00' : 'Texto'))
      .replace(/\{NOME\}/gi, linha?.nome || 'NOME')
      .replace(/\{NUM\}/gi, linha?.numero || '00');
  }

  /** Largura e altura do elemento em px (antes de girar). */
  private caixa(ctx: CanvasRenderingContext2D, el: ElementoArte): { w: number; h: number } {
    if (el.tipo === 'imagem') {
      const w = el.tamanhoCm * this.px();
      const img = this.imagens.get(el.id);
      const prop = img && img.naturalWidth ? img.naturalHeight / img.naturalWidth : 1;
      return { w, h: w * prop };
    }
    ctx.save();
    ctx.font = this.fonteCss(el);
    const w = ctx.measureText(this.textoDe(el)).width;
    ctx.restore();
    return { w, h: Math.max(4, el.tamanhoCm * this.px()) };
  }

  private ajustarDentro(el: ElementoArte): void {
    const c = this.canvas?.getContext('2d') ?? document.createElement('canvas').getContext('2d');
    if (!c) return;
    const d = this.dimensao();
    const rad = (el.rotacao * Math.PI) / 180;
    const extensao = () => {
      const { w, h } = this.caixa(c, el);
      return {
        hx: (Math.abs((w / 2) * Math.cos(rad)) + Math.abs((h / 2) * Math.sin(rad))) / this.px(),
        hy: (Math.abs((w / 2) * Math.sin(rad)) + Math.abs((h / 2) * Math.cos(rad))) / this.px(),
      };
    };
    let e = extensao();
    // encolhe até caber na área
    for (let i = 0; i < 20 && (e.hx * 2 > d.larguraCm + 0.01 || e.hy * 2 > d.alturaCm + 0.01) && el.tamanhoCm > 1; i++) {
      el.tamanhoCm = Math.max(1, +(el.tamanhoCm * 0.9).toFixed(1));
      e = extensao();
    }
    el.xCm = Math.min(Math.max(el.xCm, Math.min(e.hx, d.larguraCm / 2)), Math.max(d.larguraCm - e.hx, d.larguraCm / 2));
    el.yCm = Math.min(Math.max(el.yCm, Math.min(e.hy, d.alturaCm / 2)), Math.max(d.alturaCm - e.hy, d.alturaCm / 2));
  }

  // ---------------------------------------------------------------- ponteiro e teclado

  private pontoCanvas(ev: PointerEvent): { x: number; y: number } {
    const c = this.canvas as HTMLCanvasElement;
    const r = c.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) * c.width) / r.width, y: ((ev.clientY - r.top) * c.height) / r.height };
  }

  private elementoEm(p: { x: number; y: number }): ElementoArte | null {
    const ctx = this.canvas?.getContext('2d');
    if (!ctx) return null;
    const doArea = this.elementos.filter((x) => x.area === this.area);
    for (let i = doArea.length - 1; i >= 0; i--) {
      const el = doArea[i];
      const { w, h } = this.caixa(ctx, el);
      const rad = (-el.rotacao * Math.PI) / 180;
      const dx = p.x - el.xCm * this.px();
      const dy = p.y - el.yCm * this.px();
      const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
      const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
      // área de toque mínima de ~24 px para facilitar no celular
      if (Math.abs(lx) <= Math.max(w / 2, 12) && Math.abs(ly) <= Math.max(h / 2, 12)) return el;
    }
    return null;
  }

  aoPressionar(ev: PointerEvent): void {
    if (this.somenteLeitura) return;
    const p = this.pontoCanvas(ev);
    this.sel = this.elementoEm(p);
    if (this.sel) {
      this.arrasto = { dx: p.x - this.sel.xCm * this.px(), dy: p.y - this.sel.yCm * this.px() };
      (ev.target as HTMLElement).setPointerCapture(ev.pointerId);
    }
    this.redesenhar();
  }

  aoMover(ev: PointerEvent): void {
    if (!this.arrasto || !this.sel) return;
    const p = this.pontoCanvas(ev);
    this.sel.xCm = (p.x - this.arrasto.dx) / this.px();
    this.sel.yCm = (p.y - this.arrasto.dy) / this.px();
    this.ajustarDentro(this.sel);
    this.redesenhar();
  }

  aoSoltar(ev: PointerEvent): void {
    this.arrasto = null;
    try { (ev.target as HTMLElement).releasePointerCapture(ev.pointerId); } catch { /* já liberado */ }
  }

  aoTeclar(ev: KeyboardEvent): void {
    const e = this.sel;
    if (!e || this.somenteLeitura) return;
    const passo = ev.shiftKey ? 2 : 0.5;
    const mov: Record<string, [number, number]> = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] };
    if (mov[ev.key]) {
      ev.preventDefault();
      e.xCm += mov[ev.key][0];
      e.yCm += mov[ev.key][1];
      this.alterou(e);
    } else if (ev.key === 'Delete' || ev.key === 'Backspace') {
      ev.preventDefault();
      this.remover(e);
    }
  }

  // ---------------------------------------------------------------- salvar e concluir

  /** Gera uma prévia PNG por área que tenha elementos (RF37). */
  private gerarPrevias(): Record<string, string> {
    const out: Record<string, string> = {};
    if (!this.produto) return out;
    const salvaSel = this.sel;
    this.sel = null;
    for (const a of this.produto.areas) {
      if (!this.elementos.some((x) => x.area === a.area)) continue;
      const W = Math.round(a.larguraCm * this.px());
      const H = Math.round(a.alturaCm * this.px());
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d');
      if (!ctx) continue;
      this.desenharArea(ctx, a.area, W, H, false);
      out[a.area] = c.toDataURL('image/png');
    }
    this.sel = salvaSel;
    return out;
  }

  private json(): string {
    const j: ArteJson = { versao: 1, variacaoId: this.variacaoId, elementos: this.elementos };
    return JSON.stringify(j);
  }

  /** Salva a arte, envia as imagens novas e regrava o JSON com os ids dos arquivos. */
  private async persistir(): Promise<Arte> {
    if (!this.produto) throw new Error('sem produto');
    const lista = this.lista.map((l) => ({ nome: l.nome, numero: l.numero, tamanho: l.tamanho }));
    const base = { produtoId: this.produto.id, jsonElementos: this.json(), observacao: this.observacao.trim(), lista, previas: this.gerarPrevias() };
    let arte = this.arte ? await firstValueFrom(this.api.arteAtualizar(this.arte.id, base))
                         : await firstValueFrom(this.api.arteCriar(base));
    this.arte = arte;
    if (this.pendentes.size) {
      for (const [elId, arq] of [...this.pendentes]) {
        arte = await firstValueFrom(this.api.arteUpload(arte.id, arq));
        const novo = arte.arquivos.filter((a) => a.tipo === 'ORIGINAL' && !this.conhecidos.has(a.id)).map((a) => a.id).sort((a, b) => b - a)[0];
        if (novo) {
          this.conhecidos.add(novo);
          const el = this.elementos.find((x) => x.id === elId);
          if (el) el.arquivoId = novo;
        }
        this.pendentes.delete(elId);
      }
      arte = await firstValueFrom(this.api.arteAtualizar(arte.id, { produtoId: this.produto.id, jsonElementos: this.json(), observacao: this.observacao.trim(), lista, previas: {} }));
      this.arte = arte;
    }
    return arte;
  }

  async salvarRascunho(): Promise<void> {
    await this.executar(async () => {
      await this.persistir();
      this.aviso.set('Rascunho salvo.');
    });
  }

  async concluir(): Promise<void> {
    if (!this.produto) return;
    const p = this.produto;
    if (!this.confirmou) { this.erro.set('Confirme que conferiu a arte.'); return; }
    if (!this.elementos.length) { this.erro.set('Adicione ao menos um item à arte.'); return; }
    const qtd = this.lista.length || this.quantidade;
    if (!this.noCarrinho && this.arte?.status !== 'REPROVADA' && (!Number.isInteger(qtd) || qtd < p.qtdMinima)) {
      this.erro.set(`Quantidade mínima: ${p.qtdMinima}`);
      return;
    }
    if (this.variacaoId === null) { this.erro.set('Volte ao produto e escolha tamanho e cor.'); return; }
    await this.executar(async () => {
      const reprovada = this.arte?.status === 'REPROVADA';
      const noCarrinho = this.noCarrinho;
      const arte = await this.persistir();
      await firstValueFrom(this.api.arteConfirmar(arte.id));
      if (reprovada) {
        const ped = await firstValueFrom(this.api.arteReenviar(arte.id));
        this.router.navigate(['/pedidos', ped.id]);
      } else {
        if (!noCarrinho) {
          await firstValueFrom(this.api.carrinhoAdd({ produtoId: p.id, variacaoId: this.variacaoId as number, quantidade: qtd, arteId: arte.id }));
        }
        this.router.navigateByUrl('/carrinho');
      }
    });
  }

  private async executar(fn: () => Promise<void>): Promise<void> {
    this.erro.set('');
    this.aviso.set('');
    this.salvando.set(true);
    try {
      await fn();
    } catch (e) {
      this.erro.set(mensagemErro(e));
    } finally {
      this.salvando.set(false);
      this.redesenhar();
    }
  }

  // ---------------------------------------------------------------- utilidades

  private novoId(): string {
    return globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  /** true se a cor é clara (então o texto deve ser escuro). */
  private contraste(hex: string): boolean {
    const m = /^#?([0-9a-f]{6})/i.exec(hex);
    if (!m) return true;
    const n = parseInt(m[1], 16);
    const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
    return lum > 150;
  }

  private corContraste(): string {
    const cores = this.cfg?.cores ?? [];
    const pref = this.contraste(this.corPeca) ? '#000000' : '#FFFFFF';
    return cores.includes(pref) ? pref : cores[0] ?? pref;
  }
}
