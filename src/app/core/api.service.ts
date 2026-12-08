import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  Arte, AuthResp, Carrinho, Categoria, Divergencia, EditorConfig, ListaNome, Pagina, Pedido, PedidoResumo,
  Produto, StatusPedido, StatusPedidoResp, TipoEntrega, VendasLinha, Pix,
} from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private base = '/api';

  // ----- Autenticação -----
  cadastro(d: { nome: string; cpf: string; email: string; celular: string; senha: string; aceiteTermos: boolean }): Observable<AuthResp> {
    return this.http.post<AuthResp>(`${this.base}/auth/cadastro`, d);
  }
  login(email: string, senha: string): Observable<AuthResp> {
    return this.http.post<AuthResp>(`${this.base}/auth/login`, { email, senha });
  }
  recuperarSenha(email: string): Observable<{ mensagem: string }> {
    return this.http.post<{ mensagem: string }>(`${this.base}/auth/recuperar-senha`, { email });
  }
  redefinirSenha(token: string, senha: string): Observable<{ mensagem: string }> {
    return this.http.post<{ mensagem: string }>(`${this.base}/auth/redefinir-senha`, { token, senha });
  }

  // ----- Catálogo -----
  produtos(categoria?: Categoria | '', q?: string, ordem?: string): Observable<Produto[]> {
    let p = new HttpParams();
    if (categoria) p = p.set('categoria', categoria);
    if (q) p = p.set('q', q);
    if (ordem) p = p.set('ordem', ordem);
    return this.http.get<Produto[]>(`${this.base}/produtos`, { params: p });
  }
  produto(id: number): Observable<Produto> {
    return this.http.get<Produto>(`${this.base}/produtos/${id}`);
  }
  configEditor(): Observable<EditorConfig> {
    return this.http.get<EditorConfig>(`${this.base}/config/editor`);
  }
  configPix(): Observable<{ chaveEstatica: boolean; chavePix: string; validadeMinutos: number }> {
    return this.http.get<{ chaveEstatica: boolean; chavePix: string; validadeMinutos: number }>(`${this.base}/config/pix`);
  }

  // ----- Carrinho -----
  carrinho(): Observable<Carrinho> {
    return this.http.get<Carrinho>(`${this.base}/carrinho`);
  }
  carrinhoAdd(d: { produtoId: number; variacaoId: number; quantidade: number; arteId?: number | null }): Observable<Carrinho> {
    return this.http.post<Carrinho>(`${this.base}/carrinho/itens`, d);
  }
  carrinhoQtd(id: number, quantidade: number): Observable<Carrinho> {
    return this.http.patch<Carrinho>(`${this.base}/carrinho/itens/${id}`, { quantidade });
  }
  carrinhoRemover(id: number): Observable<Carrinho> {
    return this.http.delete<Carrinho>(`${this.base}/carrinho/itens/${id}`);
  }

  // ----- Arte -----
  arteCriar(d: { produtoId: number; jsonElementos: string; observacao: string; lista: ListaNome[]; previas: Record<string, string> }): Observable<Arte> {
    return this.http.post<Arte>(`${this.base}/artes`, d);
  }
  arteAtualizar(id: number, d: { produtoId: number; jsonElementos: string; observacao: string; lista: ListaNome[]; previas: Record<string, string> }): Observable<Arte> {
    return this.http.put<Arte>(`${this.base}/artes/${id}`, d);
  }
  arte(id: number): Observable<Arte> {
    return this.http.get<Arte>(`${this.base}/artes/${id}`);
  }
  arteUpload(id: number, arquivo: File): Observable<Arte> {
    const f = new FormData();
    f.append('arquivo', arquivo);
    return this.http.post<Arte>(`${this.base}/artes/${id}/arquivos`, f);
  }
  arteConfirmar(id: number): Observable<Arte> {
    return this.http.post<Arte>(`${this.base}/artes/${id}/confirmar`, { confirmo: true });
  }
  arteReenviar(id: number): Observable<Pedido> {
    return this.http.post<Pedido>(`${this.base}/artes/${id}/reenviar`, { confirmo: true });
  }
  /** Arquivos de arte exigem o token, então são baixados como blob pelo HttpClient. */
  arquivoBlob(id: number): Observable<Blob> {
    return this.http.get(`${this.base}/arquivos/${id}`, { responseType: 'blob' });
  }

  // ----- Pedidos e pagamento -----
  pedidoCriar(tipoEntrega: TipoEntrega, enderecoEntrega: string | null): Observable<Pedido> {
    return this.http.post<Pedido>(`${this.base}/pedidos`, { tipoEntrega, enderecoEntrega });
  }
  pedidos(): Observable<PedidoResumo[]> {
    return this.http.get<PedidoResumo[]>(`${this.base}/pedidos`);
  }
  pedido(id: number): Observable<Pedido> {
    return this.http.get<Pedido>(`${this.base}/pedidos/${id}`);
  }
  pedidoCancelar(id: number): Observable<Pedido> {
    return this.http.post<Pedido>(`${this.base}/pedidos/${id}/cancelar`, {});
  }
  pixGerar(id: number): Observable<Pix> {
    return this.http.post<Pix>(`${this.base}/pedidos/${id}/pix`, {});
  }
  pixVerificar(id: number): Observable<StatusPedidoResp> {
    return this.http.post<StatusPedidoResp>(`${this.base}/pedidos/${id}/pix/verificar`, {});
  }
  pedidoStatus(id: number): Observable<StatusPedidoResp> {
    return this.http.get<StatusPedidoResp>(`${this.base}/pedidos/${id}/status`);
  }
  // ----- Administração -----
  adminProdutos(): Observable<Produto[]> {
    return this.http.get<Produto[]>(`${this.base}/admin/produtos`);
  }
  adminProdutoCriar(p: unknown): Observable<Produto> {
    return this.http.post<Produto>(`${this.base}/admin/produtos`, p);
  }
  adminProdutoAtualizar(id: number, p: unknown): Observable<Produto> {
    return this.http.put<Produto>(`${this.base}/admin/produtos/${id}`, p);
  }
  adminProdutoFoto(id: number, foto: File): Observable<Produto> {
    const form = new FormData();
    form.append('foto', foto);
    return this.http.post<Produto>(`${this.base}/admin/produtos/${id}/foto`, form);
  }
  adminPedidos(status: StatusPedido | '', numero: string, pagina: number): Observable<Pagina<PedidoResumo>> {
    let p = new HttpParams().set('pagina', pagina);
    if (status) p = p.set('status', status);
    if (numero) p = p.set('numero', numero);
    return this.http.get<Pagina<PedidoResumo>>(`${this.base}/admin/pedidos`, { params: p });
  }
  adminPedido(id: number): Observable<Pedido> {
    return this.http.get<Pedido>(`${this.base}/admin/pedidos/${id}`);
  }
  adminStatus(id: number, status: StatusPedido, observacao: string, codigoRastreio: string): Observable<Pedido> {
    return this.http.patch<Pedido>(`${this.base}/admin/pedidos/${id}/status`, { status, observacao, codigoRastreio });
  }
  adminAprovarArte(arteId: number): Observable<Pedido> {
    return this.http.post<Pedido>(`${this.base}/admin/artes/${arteId}/aprovar`, {});
  }
  adminReprovarArte(arteId: number, motivo: string): Observable<Pedido> {
    return this.http.post<Pedido>(`${this.base}/admin/artes/${arteId}/reprovar`, { motivo });
  }
  adminEstorno(id: number, motivo: string): Observable<Pedido> {
    return this.http.post<Pedido>(`${this.base}/admin/pedidos/${id}/estorno`, { motivo });
  }
  adminPixConfirmarManual(id: number): Observable<Pedido> {
    return this.http.post<Pedido>(`${this.base}/admin/pedidos/${id}/pix/confirmar-manual`, {});
  }
  adminDivergencias(): Observable<Divergencia[]> {
    return this.http.get<Divergencia[]>(`${this.base}/admin/divergencias`);
  }
  adminVendas(de: string, ate: string): Observable<VendasLinha[]> {
    return this.http.get<VendasLinha[]>(`${this.base}/admin/relatorios/vendas`, { params: { de, ate } });
  }
  adminVendasCsv(de: string, ate: string): Observable<Blob> {
    return this.http.get(`${this.base}/admin/relatorios/vendas.csv`, { params: { de, ate }, responseType: 'blob' });
  }
}
