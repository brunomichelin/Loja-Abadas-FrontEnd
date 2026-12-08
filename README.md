# Garra Brasil - Loja de Abadás

Frontend da loja Garra Brasil, desenvolvido em Angular. O projeto oferece catálogo de produtos, personalização de artes, carrinho, checkout, pagamento via PIX e área administrativa para gerenciamento de pedidos e produtos.

## Funcionalidades

- Catálogo de abadás e camisas de futebol
- Filtros e busca de produtos
- Cadastro, login e recuperação de senha
- Editor de personalização com textos, imagens e lista de nomes
- Carrinho e finalização de pedidos
- Pagamento PIX
- Acompanhamento de pedidos e código de rastreio
- Painel administrativo de pedidos, produtos, vendas e divergências de pagamento
- Aprovação ou reprovação de artes enviadas pelos clientes
- Exportação de relatório de vendas em CSV

## Tecnologias

- Angular 21
- TypeScript 5.9
- RxJS 7.8
- QR Code
- Nginx
- Docker

## Estrutura

```text
src/
├── app/
│   ├── admin/          # Telas do painel administrativo
│   ├── core/           # API, autenticação, guards e modelos
│   ├── editor/         # Editor de personalização da arte
│   ├── pages/          # Páginas públicas e da área do cliente
│   ├── shared/         # Componentes e utilidades compartilhadas
│   ├── app.routes.ts   # Rotas da aplicação
│   └── app.component.ts
├── assets/             # Imagens e ícones
├── index.html
├── main.ts
└── styles.css
```

## Pré-requisitos

- Node.js 22 ou superior
- npm
- Back-end disponível na porta `8080`

## Execução local

Instale as dependências:

```bash
npm install
```

Inicie o servidor de desenvolvimento:

```bash
npm start
```

A aplicação ficará disponível em `http://localhost:4200`.

As chamadas feitas para `/api` são encaminhadas pelo proxy de desenvolvimento para `http://localhost:8080`. Essa configuração está definida em `proxy.conf.json`.

## Scripts

```bash
npm start       # servidor de desenvolvimento com proxy da API
npm run build   # build de produção
npm test        # testes Angular
```

## Build de produção

Para gerar os arquivos estáticos:

```bash
npm run build
```

Os arquivos serão gerados em `dist/loja-abadas/browser`.

## Docker

O projeto possui um `Dockerfile` para gerar a imagem e um `nginx.conf` para servir a aplicação Angular e encaminhar a API.

Construir a imagem:

```bash
docker build -t loja-abadas-front .
```

Executar o container:

```bash
docker run --rm -p 80:80 loja-abadas-front
```

No Nginx, as requisições iniciadas por `/api/` são encaminhadas ao serviço chamado `api` na porta `8080`. Para uso em Docker Compose, ambos os serviços devem estar na mesma rede.

```nginx
location /api/ {
    proxy_pass http://api:8080;
}
```

As rotas internas do Angular são redirecionadas para `index.html`, permitindo o funcionamento direto de URLs como `/produto/1` e `/admin/pedidos`.
