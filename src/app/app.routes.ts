import { Routes } from '@angular/router';
import { adminGuard, clienteGuard } from './core/guards';

export const routes: Routes = [
  // ----- Público -----
  { path: '', loadComponent: () => import('./pages/catalogo.component').then((m) => m.CatalogoComponent), title: 'Catálogo' },
  { path: 'quem-somos', loadComponent: () => import('./pages/quem-somos.component').then((m) => m.QuemSomosComponent), title: 'Quem somos' },
  { path: 'produto/:id', loadComponent: () => import('./pages/produto.component').then((m) => m.ProdutoComponent), title: 'Produto' },
  { path: 'login', loadComponent: () => import('./pages/login.component').then((m) => m.LoginComponent), title: 'Entrar' },
  { path: 'cadastro', loadComponent: () => import('./pages/cadastro.component').then((m) => m.CadastroComponent), title: 'Criar conta' },
  { path: 'recuperar-senha', loadComponent: () => import('./pages/recuperar-senha.component').then((m) => m.RecuperarSenhaComponent), title: 'Recuperar senha' },
  { path: 'redefinir-senha', loadComponent: () => import('./pages/redefinir-senha.component').then((m) => m.RedefinirSenhaComponent), title: 'Nova senha' },

  // ----- Cliente (exige login) -----
  { path: 'editor/:produtoId', canActivate: [clienteGuard], loadComponent: () => import('./editor/editor.component').then((m) => m.EditorComponent), title: 'Montar arte' },
  { path: 'carrinho', canActivate: [clienteGuard], loadComponent: () => import('./pages/carrinho.component').then((m) => m.CarrinhoComponent), title: 'Carrinho' },
  { path: 'checkout', canActivate: [clienteGuard], loadComponent: () => import('./pages/checkout.component').then((m) => m.CheckoutComponent), title: 'Finalizar pedido' },
  { path: 'pagamento/:id', canActivate: [clienteGuard], loadComponent: () => import('./pages/pagamento.component').then((m) => m.PagamentoComponent), title: 'Pagamento PIX' },
  { path: 'pedidos', canActivate: [clienteGuard], loadComponent: () => import('./pages/meus-pedidos.component').then((m) => m.MeusPedidosComponent), title: 'Meus pedidos' },
  { path: 'pedidos/:id', canActivate: [clienteGuard], loadComponent: () => import('./pages/pedido-detalhe.component').then((m) => m.PedidoDetalheComponent), title: 'Pedido' },

  // ----- Administração -----
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () => import('./admin/admin-layout.component').then((m) => m.AdminLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'pedidos' },
      { path: 'pedidos', loadComponent: () => import('./admin/admin-pedidos.component').then((m) => m.AdminPedidosComponent), title: 'Pedidos' },
      { path: 'pedidos/:id', loadComponent: () => import('./admin/admin-pedido.component').then((m) => m.AdminPedidoComponent), title: 'Pedido' },
      { path: 'produtos', loadComponent: () => import('./admin/admin-produtos.component').then((m) => m.AdminProdutosComponent), title: 'Produtos' },
      { path: 'produtos/novo', loadComponent: () => import('./admin/admin-produto-form.component').then((m) => m.AdminProdutoFormComponent), title: 'Novo produto' },
      { path: 'produtos/:id', loadComponent: () => import('./admin/admin-produto-form.component').then((m) => m.AdminProdutoFormComponent), title: 'Editar produto' },
      { path: 'relatorios', loadComponent: () => import('./admin/admin-relatorios.component').then((m) => m.AdminRelatoriosComponent), title: 'Relatórios' },
      { path: 'divergencias', loadComponent: () => import('./admin/admin-divergencias.component').then((m) => m.AdminDivergenciasComponent), title: 'Divergências de pagamento' },
    ],
  },

  { path: '**', redirectTo: '' },
];
