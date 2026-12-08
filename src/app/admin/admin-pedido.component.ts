import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AreaArte, Arte, ArteJson, ElementoArte, Pedido, Produto, ROTULO_AREA, ROTULO_STATUS, StatusPedido } from '../core/models';
import { mensagemErro } from '../core/auth.interceptor';
import { baixarBlob, classeStatus } from '../shared/util';
import { ArqImgComponent } from '../shared/arq-img.component';

/** Transições manuais que o servidor aceita (espelha RegrasStatus no back-end). */
const PROXIMOS: Partial<Record<StatusPedido, StatusPedido[]>> = {
  AGUARDANDO_PAGAMENTO: ['CANCELADO'],
  EM_PRODUCAO: ['PRONTO'],
  PRONTO: ['ENVIADO', 'ENTREGUE'],
  ENVIADO: ['ENTREGUE'],
};
const ESTORNAVEIS: StatusPedido[] = ['PAGO', 'ARTE_EM_ANALISE', 'ARTE_REPROVADA', 'EM_PRODUCAO', 'AGUARDANDO_SALDO', 'PRONTO'];

@Component({
  selector: 'app-admin-pedido',
  standalone: true,
  imports: [FormsModule, RouterLink, CurrencyPipe, DatePipe, ArqImgComponent],
  template: `
    <p><a routerLink="/admin/pedidos">← Pedidos</a></p>
    @if (erro()) { <div class="alerta erro" role="alert">{{ erro() }}</div> }
    @if (ok()) { <div class="alerta ok" role="status">{{ ok() }}</div> }
    @if (pedido(); as p) {
      <h2 style="margin-top:0">Pedido {{ p.numero }} <span [class]="'selo ' + classe(p.status)">{{ rotulo[p.status] }}</span></h2>
      <div class="duas">
        <div class="card">
          <strong>{{ p.clienteNome }}</strong><br />
          {{ p.clienteEmail }}<br />
          @if (p.clienteCelular) { WhatsApp: {{ p.clienteCelular }}<br /> }
          <span class="mudo">{{ p.tipoEntrega === 'RETIRADA' ? 'Retirada na loja' : 'Entrega: ' + p.enderecoEntrega }}</span><br />
          <span class="mudo">Criado em {{ p.criadoEm | date: 'dd/MM/yyyy HH:mm' }}@if (p.prazoPrometido) { · prazo {{ p.prazoPrometido | date: 'dd/MM/yyyy' }} }</span>
          <p class="total">{{ p.total | currency: 'BRL' }}</p>
          @if (p.pix) {
            <span class="mudo">PIX {{ p.pix.status }} · txid {{ p.pix.txid }}</span>
            @if (chaveEstatica() && p.pix.status === 'PENDENTE'
              && (p.status === 'AGUARDANDO_PAGAMENTO' || p.status === 'AGUARDANDO_SALDO')) {
              <p class="mudo">Confira o crédito no extrato bancário antes de confirmar.</p>
              <button class="btn pequeno" type="button" (click)="confirmarPix(p)" [disabled]="ocupado()">Confirmar PIX recebido</button>
            }
          }
        </div>
        <div class="card">
          <h3 style="margin-top:0">Alterar situação</h3>
          @if (p.status === 'AGUARDANDO_SALDO') {
            <p class="mudo">Produto pronto. Aguardando o pagamento do saldo de 50% para liberar a entrega ou retirada.</p>
          } @else if (proximos(p).length) {
            <label for="novo">Nova situação</label>
            <select id="novo" [(ngModel)]="novoStatus">
              @for (s of proximos(p); track s) { <option [value]="s">{{ rotulo[s] }}</option> }
            </select>
            @if (novoStatus === 'ENVIADO') {
              <label for="rastreio">Código de rastreio (opcional)</label>
              <input id="rastreio" [(ngModel)]="rastreio" />
            }
            <label for="obs">Observação (enviada ao cliente)</label>
            <input id="obs" [(ngModel)]="obs" />
            <div class="acoes"><button class="btn" type="button" (click)="mudarStatus(p)" [disabled]="ocupado()">Salvar</button></div>
          } @else {
            <p class="mudo">Sem ações manuais neste momento. A situação avança sozinha com o pagamento e a aprovação da arte.</p>
          }
          @if (estornavel(p)) {
            <h3>Estorno PIX</h3>
            @if (chaveEstatica()) {
              <p class="mudo">Faça a devolução diretamente pelo banco. O estorno não pode ser automatizado para uma chave estática.</p>
            } @else {
              <label for="motivo-est">Motivo</label>
              <input id="motivo-est" [(ngModel)]="motivoEstorno" />
              <div class="acoes"><button class="btn perigo" type="button" (click)="estornar(p)" [disabled]="ocupado()">Estornar e cancelar</button></div>
            }
          }
        </div>
      </div>

      <h2>Itens e artes</h2>
      @for (i of p.itens; track i.id) {
        <div class="card">
          <strong>{{ i.quantidade }}× {{ i.produtoNome }}</strong>
          <span class="mudo"> · Tamanho {{ i.tamanho }} · {{ i.cor }} · {{ i.precoUnitario | currency: 'BRL' }}</span>
          @if (i.arte; as a) {
            <p>Arte (versão {{ a.versao }}):
              @switch (a.status) {
                @case ('APROVADA') { <span class="selo ok">aprovada</span> }
                @case ('REPROVADA') { <span class="selo ruim">reprovada</span> }
                @case ('ENVIADA') { <span class="selo info">aguardando análise</span> }
                @default { <span class="selo">rascunho</span> }
              }
              @if (a.motivoReprovacao) { <span class="mudo"> · {{ a.motivoReprovacao }}</span> }
            </p>
              @if (a.observacao) {
                <div class="card" style="margin:10px 0">
                  <strong>Observação da arte</strong>
                  <p style="white-space:pre-wrap;margin-bottom:0">{{ a.observacao }}</p>
                </div>
              }
            <div class="grade" style="grid-template-columns:repeat(auto-fill,minmax(180px,1fr))">
              @for (f of a.arquivos; track f.id) {
                <figure style="margin:0">
                  @if (f.tipo === 'PREVIA') {
                    <app-arq-img [id]="f.id" [alt]="'Prévia'" />
                    <figcaption class="mudo">Prévia {{ f.area ? areas[f.area] : '' }}</figcaption>
                  } @else {
                    <button type="button" class="btn secundario pequeno" (click)="baixar(f.id, f.nomeOriginal)">Baixar {{ f.nomeOriginal }}</button>
                  }
                </figure>
              }
            </div>
            @if (areasComPrevia(a).length) {
              <div style="margin-top:12px">
                @if (a.lista.length) {
                  <label [for]="'svg-peca-' + a.id">Peça para exportar</label>
                  <select [id]="'svg-peca-' + a.id" [ngModel]="linhasSvg[a.id] ?? 0" (ngModelChange)="selecionarLinhaSvg(a.id, $event)">
                    @for (l of a.lista; track $index) {
                      <option [ngValue]="$index">{{ l.nome || 'Sem nome' }} · Nº {{ l.numero || '—' }} ({{ l.tamanho || 'sem tamanho' }})</option>
                    }
                  </select>
                }
                <label [for]="'svg-area-' + a.id">Área para baixar</label>
                <select [id]="'svg-area-' + a.id"
                  [ngModel]="areasSvg[a.id] ?? areasComPrevia(a)[0]"
                  (ngModelChange)="selecionarAreaSvg(a.id, $event)">
                  @for (area of areasComPrevia(a); track area) {
                    <option [ngValue]="area">{{ rotuloAreaDownload(area) }}</option>
                  }
                </select>
                <div class="acoes">
                  <button class="btn secundario pequeno" type="button" (click)="baixarSvgSelecionado(a)" [disabled]="exportandoSvg()">
                    Baixar SVG
                  </button>
                </div>
                <p class="mudo">O SVG mantém os textos editáveis, com fonte e altura em centímetros, e incorpora as imagens da arte.</p>
              </div>
            }
            @if (a.lista.length) {
              <details style="margin-top:10px">
                <summary>Lista de nomes ({{ a.lista.length }} peças)</summary>
                <div class="tabela-rolagem" style="max-height:260px;overflow:auto">
                  <table><thead><tr><th>#</th><th>Nome</th><th>Nº</th><th>Tam.</th></tr></thead>
                    <tbody>@for (l of a.lista; track $index) { <tr><td>{{ $index + 1 }}</td><td>{{ l.nome }}</td><td>{{ l.numero }}</td><td>{{ l.tamanho }}</td></tr> }</tbody>
                  </table>
                </div>
              </details>
            }
            @if (a.status === 'ENVIADA' && (p.status === 'ARTE_EM_ANALISE' || p.status === 'ARTE_REPROVADA')) {
              <div class="acoes">
                <button class="btn" type="button" (click)="aprovar(a.id)" [disabled]="ocupado()">Aprovar arte</button>
              </div>
              <label [for]="'rep' + a.id">Reprovar com motivo (o cliente recebe e envia nova arte)</label>
              <div class="linha">
                <input [id]="'rep' + a.id" [(ngModel)]="motivos[a.id]" placeholder="Ex.: imagem com baixa resolução" />
                <div class="fixo"><button class="btn perigo" type="button" (click)="reprovar(a.id)" [disabled]="ocupado()">Reprovar</button></div>
              </div>
            }
          }
        </div>
      }

      <h2>Histórico</h2>
      <ul class="linha-tempo">
        @for (h of p.historico; track $index) {
          <li><strong>{{ rotulo[h.para] }}</strong> <span class="mudo">· {{ h.em | date: 'dd/MM/yyyy HH:mm' }} · {{ h.usuario }}</span>
            @if (h.observacao) { <br /><span class="mudo">{{ h.observacao }}</span> }</li>
        }
      </ul>
    }
  `,
})
export class AdminPedidoComponent implements OnInit {
  @Input() id!: string;
  private api = inject(ApiService);
  private produtosParaSvg: Produto[] | null = null;

  pedido = signal<Pedido | null>(null);
  erro = signal('');
  ok = signal('');
  ocupado = signal(false);
  chaveEstatica = signal(false);
  exportandoSvg = signal(false);
  rotulo = ROTULO_STATUS;
  areas = ROTULO_AREA;
  classe = classeStatus;

  novoStatus: StatusPedido = 'PRONTO';
  obs = '';
  rastreio = '';
  motivoEstorno = '';
  motivos: Record<number, string> = {};
  linhasSvg: Record<number, number> = {};
  areasSvg: Record<number, AreaArte> = {};

  ngOnInit(): void {
    this.api.configPix().subscribe({
      next: (c) => this.chaveEstatica.set(c.chaveEstatica),
      error: (e) => this.erro.set(mensagemErro(e, 'Não foi possível carregar a configuração do PIX.')),
    });
    this.api.adminPedido(Number(this.id)).subscribe({
      next: (p) => this.definir(p),
      error: (e) => this.erro.set(mensagemErro(e, 'Pedido não encontrado.')),
    });
  }

  proximos(p: Pedido): StatusPedido[] {
    return PROXIMOS[p.status] ?? [];
  }

  estornavel(p: Pedido): boolean {
    return ESTORNAVEIS.includes(p.status);
  }

  mudarStatus(p: Pedido): void {
    this.rodar(this.api.adminStatus(p.id, this.novoStatus, this.obs, this.rastreio), 'Situação atualizada.');
  }

  confirmarPix(p: Pedido): void {
    if (!confirm('Confirme somente após verificar o crédito correspondente no extrato bancário.')) return;
    this.rodar(this.api.adminPixConfirmarManual(p.id), 'PIX confirmado após conferência bancária.');
  }

  aprovar(arteId: number): void {
    this.rodar(this.api.adminAprovarArte(arteId), 'Arte aprovada.');
  }

  reprovar(arteId: number): void {
    const m = (this.motivos[arteId] ?? '').trim();
    if (!m) { this.erro.set('Informe o motivo da reprovação.'); return; }
    this.rodar(this.api.adminReprovarArte(arteId, m), 'Arte reprovada. O cliente foi avisado.');
  }

  estornar(p: Pedido): void {
    if (!this.motivoEstorno.trim()) { this.erro.set('Informe o motivo do estorno.'); return; }
    if (!confirm('Devolver o valor ao cliente e cancelar o pedido?')) return;
    this.rodar(this.api.adminEstorno(p.id, this.motivoEstorno.trim()), 'Estorno registrado.');
  }

  baixar(id: number, nome: string): void {
    this.api.arquivoBlob(id).subscribe({ next: (b) => baixarBlob(b, nome), error: (e) => this.erro.set(mensagemErro(e)) });
  }

  temPrevia(arte: Arte, area: AreaArte): boolean {
    return arte.arquivos.some((f) => f.tipo === 'PREVIA' && f.area === area);
  }

  areasComPrevia(arte: Arte): AreaArte[] {
    return (Object.keys(ROTULO_AREA) as AreaArte[]).filter((area) => this.temPrevia(arte, area));
  }

  rotuloAreaDownload(area: AreaArte): string {
    return ROTULO_AREA[area];
  }

  selecionarAreaSvg(arteId: number, area: AreaArte): void {
    this.areasSvg[arteId] = area;
  }

  baixarSvgSelecionado(arte: Arte): void {
    const area = this.areasSvg[arte.id] ?? this.areasComPrevia(arte)[0];
    if (area) void this.baixarSvg(arte, area);
  }

  selecionarLinhaSvg(arteId: number, indice: number | string): void {
    this.linhasSvg[arteId] = Number(indice);
  }

  async baixarSvg(arte: Arte, area: AreaArte): Promise<void> {
    if (this.exportandoSvg()) return;
    this.erro.set('');
    this.exportandoSvg.set(true);
    try {
      const [produto, cfg] = await Promise.all([
        this.obterProdutoAdmin(arte.produtoId),
        firstValueFrom(this.api.configEditor()),
      ]);
      const dimensao = produto.areas.find((a) => a.area === area);
      if (!dimensao) throw new Error(`O produto não possui uma área de ${this.areas[area].toLowerCase()}.`);

      let composicao: ArteJson;
      try {
        composicao = JSON.parse(arte.jsonElementos) as ArteJson;
      } catch {
        throw new Error('Não foi possível ler os elementos salvos nesta arte.');
      }
      if (!composicao || !Array.isArray(composicao.elementos)) throw new Error('A composição salva não contém elementos válidos.');
      const elementos = composicao.elementos.filter((e) => e.area === area);
      if (!elementos.length) throw new Error(`Não há elementos na área ${this.areas[area].toLowerCase()}.`);

      const linha = arte.lista[this.linhasSvg[arte.id] ?? 0];
      const corFundo = produto.variacoes.find((v) => v.id === composicao.variacaoId)?.corHex || '#555555';
      const pxPorCm = cfg.pxPorCm;
      if (!Number.isFinite(pxPorCm) || pxPorCm <= 0) throw new Error('A escala da arte não está configurada corretamente.');
      const larguraPx = Math.round(dimensao.larguraCm * pxPorCm);
      const alturaPx = Math.round(dimensao.alturaCm * pxPorCm);
      const conteudo: string[] = [];

      for (const elemento of elementos) {
        if (elemento.tipo === 'imagem') {
          conteudo.push(await this.svgImagem(arte, elemento, pxPorCm));
        } else {
          conteudo.push(this.svgTexto(elemento, linha, pxPorCm));
        }
      }

      const descricao = elementos
        .filter((e) => e.tipo !== 'imagem')
        .map((e) => {
          const texto = this.textoDoElemento(e, linha);
          return `${texto}: fonte ${e.fonte}, altura ${e.tamanhoCm} cm`;
        })
        .join('; ');
      const svg = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        `<svg xmlns="http://www.w3.org/2000/svg" width="${dimensao.larguraCm}cm" height="${dimensao.alturaCm}cm" viewBox="0 0 ${larguraPx} ${alturaPx}" version="1.1">`,
        `<title>${this.escaparXml(`${produto.nome} - ${this.areas[area]}`)}</title>`,
        `<desc>${this.escaparXml(`Área de ${dimensao.larguraCm} x ${dimensao.alturaCm} cm. O fundo colorido é apenas para visualização e não será impresso. ${descricao}`)}</desc>`,
        '<style>@media print{.fundo-peca{display:none}}</style>',
        `<rect class="fundo-peca" width="${larguraPx}" height="${alturaPx}" fill="${this.escaparXml(corFundo)}"/>`,
        ...conteudo,
        '</svg>',
      ].join('\n');
      const nomePeca = linha ? `_${linha.nome || 'sem-nome'}_${linha.numero || 'sem-numero'}` : '';
      const nomeArquivo = `arte_${arte.id}_${area.toLowerCase()}${nomePeca ? `_${this.nomeSeguro(nomePeca)}` : ''}.svg`;
      baixarBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), nomeArquivo);
    } catch (e) {
      this.erro.set(e instanceof Error ? e.message : mensagemErro(e));
    } finally {
      this.exportandoSvg.set(false);
    }
  }

  private async svgImagem(arte: Arte, elemento: ElementoArte, pxPorCm: number): Promise<string> {
    if (!elemento.arquivoId) throw new Error(`A imagem "${elemento.conteudo}" não está disponível para exportação.`);
    const arquivo = arte.arquivos.find((f) => f.id === elemento.arquivoId);
    const blob = await firstValueFrom(this.api.arquivoBlob(elemento.arquivoId));
    const tipo = !blob.type || blob.type === 'application/octet-stream'
      ? this.tipoImagem(arquivo?.nomeOriginal ?? elemento.conteudo)
      : blob.type;
    if (tipo === 'application/pdf') {
      throw new Error(`A imagem "${elemento.conteudo}" é um PDF e não pode ser incorporada ao SVG. Baixe o arquivo original.`);
    }
    if (!tipo.startsWith('image/')) throw new Error(`Formato de imagem não suportado para "${elemento.conteudo}".`);

    const dataUrl = await this.blobDataUrl(blob.type === tipo ? blob : blob.slice(0, blob.size, tipo));
    const { width, height } = await this.dimensoesImagem(dataUrl);
    const largura = elemento.tamanhoCm * pxPorCm;
    const altura = largura * height / width;
    return `<g transform="translate(${elemento.xCm * pxPorCm} ${elemento.yCm * pxPorCm}) rotate(${elemento.rotacao})"><image href="${dataUrl}" x="${-largura / 2}" y="${-altura / 2}" width="${largura}" height="${altura}" preserveAspectRatio="none"/></g>`;
  }

  private svgTexto(elemento: ElementoArte, linha: Arte['lista'][number] | undefined, pxPorCm: number): string {
    const texto = this.textoDoElemento(elemento, linha);
    const tamanhoPx = Math.max(4, elemento.tamanhoCm * pxPorCm);
    const rotacao = elemento.rotacao ? ` rotate(${elemento.rotacao})` : '';
    return `<g transform="translate(${elemento.xCm * pxPorCm} ${elemento.yCm * pxPorCm})${rotacao}"><title>${this.escaparXml(`Fonte ${elemento.fonte}, altura ${elemento.tamanhoCm} cm`)}</title><text x="0" y="0" text-anchor="middle" dominant-baseline="central" font-family="${this.escaparXml(elemento.fonte)}" font-size="${tamanhoPx}" fill="${this.escaparXml(elemento.cor)}">${this.escaparXml(texto)}</text></g>`;
  }

  private textoDoElemento(elemento: ElementoArte, linha: Arte['lista'][number] | undefined): string {
    if (elemento.variavel && linha) {
      const valor = elemento.variavel === 'nome' ? linha.nome : linha.numero;
      return valor || (elemento.variavel === 'nome' ? 'NOME' : '00');
    }
    return (elemento.conteudo || (elemento.tipo === 'numero' ? '00' : 'Texto'))
      .replace(/\{NOME\}/gi, linha?.nome || 'NOME')
      .replace(/\{NUM\}/gi, linha?.numero || '00');
  }

  private blobDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Não foi possível ler a imagem original.'));
      reader.onerror = () => reject(new Error('Não foi possível ler a imagem original.'));
      reader.readAsDataURL(blob);
    });
  }

  private dimensoesImagem(src: string): Promise<{ width: number; height: number }> {
    return new Promise((resolve, reject) => {
      const imagem = new Image();
      imagem.onload = () => imagem.naturalWidth && imagem.naturalHeight
        ? resolve({ width: imagem.naturalWidth, height: imagem.naturalHeight })
        : reject(new Error('A imagem original não possui dimensões válidas.'));
      imagem.onerror = () => reject(new Error('Não foi possível abrir uma imagem original da arte.'));
      imagem.src = src;
    });
  }

  private tipoImagem(nome: string): string {
    const extensao = nome.split('.').pop()?.toLowerCase();
    return ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml', pdf: 'application/pdf' } as Record<string, string>)[extensao ?? ''] ?? '';
  }

  private async obterProdutoAdmin(id: number): Promise<Produto> {
    this.produtosParaSvg ??= await firstValueFrom(this.api.adminProdutos());
    const produto = this.produtosParaSvg.find((p) => p.id === id);
    if (!produto) throw new Error('Não foi possível encontrar as dimensões do produto para exportar a arte.');
    return produto;
  }

  private escaparXml(valor: string): string {
    return valor.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }

  private nomeSeguro(valor: string): string {
    return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  }

  private rodar(req: import('rxjs').Observable<Pedido>, msg: string): void {
    this.erro.set('');
    this.ok.set('');
    this.ocupado.set(true);
    req.subscribe({
      next: (p) => { this.definir(p); this.ok.set(msg); this.ocupado.set(false); this.obs = ''; this.rastreio = ''; },
      error: (e) => { this.erro.set(mensagemErro(e)); this.ocupado.set(false); },
    });
  }

  private definir(p: Pedido): void {
    this.pedido.set(p);
    this.novoStatus = (PROXIMOS[p.status] ?? [])[0] ?? 'PRONTO';
  }
}
