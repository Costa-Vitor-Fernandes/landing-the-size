# Embed do provador por marca

Cada loja tem uma URL de script própria:

```html
<script src="https://SEU_DOMINIO/api/embed/SUA-MARCA" async data-usize-embed></script>
```

Ela pode ser colada uma vez no layout global da loja. O script:

- só injeta o botão em páginas de produto;
- lê imagem, categoria e produto do JSON-LD, Open Graph e breadcrumb;
- abre o provador em um modal;
- usa a configuração pública da marca, sem expor a chave privada;
- re-injeta o botão em navegações SPA (`pushState`, `popstate`, hashchange).

## Onde colar

### Shopify

Tema → **Edit code** → `layout/theme.liquid`, antes de `</body>`.

```html
<script src="https://SEU_DOMINIO/api/embed/SUA-MARCA" async data-usize-embed></script>
```

### Nuvemshop

Layout → `layout.tpl`, antes de `</body>`.

### Tray

Layout → `layout.twig`, antes de `</body>`.

### WooCommerce

Aparência → Editor de arquivos do tema → `footer.php`, antes de `</body>`.

Também funciona via hook no `functions.php`:

```php
add_action('wp_footer', function () {
  echo '<script src="https://SEU_DOMINIO/api/embed/SUA-MARCA" async data-usize-embed></script>';
});
```

### Outras plataformas

Cole a tag no template da página de produto ou no layout global, antes de
`</body>`. Basta a plataforma permitir HTML personalizado.

## Auto-detecção

O script tenta obter:

| Dado | Fontes |
| --- | --- |
| Imagem | JSON-LD `Product.image`, `og:image`, seletores comuns de galeria |
| Categoria | JSON-LD `category`, `product:category`, breadcrumb, classes de categoria |
| Produto | `sku`, `productID`, `mpn`, `data-product-id` |
| Botão | Próximo a `.product-form`, `.summary`, `.product-info`, `.product` |

Se a página não tiver contexto de produto, o botão não é injetado.

## Overrides opcionais

A tag aceita atributos para casos em que a auto-detecção não acerta:

```html
<script
  src="https://SEU_DOMINIO/api/embed/SUA-MARCA"
  async
  data-usize-embed
  data-category="Blusa / Camiseta"
  data-image="https://loja.com/camisa.jpg"
  data-product-id="123"
  data-target=".product-form"
  data-position="after"
  data-button-text="Provador Virtual"
></script>
```

`data-position`: `before`, `after`, `append` ou `center`.

## Endpoint público da marca

O script consulta:

```text
GET https://SEU_DOMINIO/api/public/SUA-MARCA
```

Resposta resumida:

```json
{
  "active": true,
  "brand": {
    "slug": "atelie-mare-a1b2c3",
    "name": "Ateliê Maré",
    "plan": "Pro",
    "status": "active"
  },
  "categories": ["Blusa / Camiseta", "Calça"],
  "tables": [
    {
      "name": "Camisetas básicas",
      "category": "Blusa / Camiseta",
      "columns": ["Busto", "Cintura", "Quadril"],
      "columnModes": { "Busto": "fixed", "Cintura": "range", "Quadril": "fixed" },
      "unit": "cm",
      "sizes": [
        {
          "name": "M",
          "values": ["96", "76-80", "102"],
          "measures": [
            { "kind": "fixed", "value": 96 },
            { "kind": "range", "min": 76, "max": 80 },
            { "kind": "fixed", "value": 102 }
          ]
        }
      ]
    }
  ]
}
```

Esse endpoint não retorna e-mail, chave de API nem dados de cobrança. Se a
assinatura estiver inativa, retorna `active: false` e nenhuma tabela.

O iframe também recebe o endpoint no parâmetro `api`, para que o app do provador
possa buscar as tabelas diretamente.

## API server-to-server

Para integrações fora do embed, use a chave privada apenas no backend:

```bash
curl https://SEU_DOMINIO/api/tenant/me \
  -H "X-Api-Key: usize_..."
```

Nunca coloque essa chave em `data-*`, HTML, JavaScript de frontend ou no iframe.

## Segurança

- O slug da marca é público, como um nome de tenant.
- A chave privada continua sendo o único segredo de leitura administrativa.
- As tabelas são dados de catálogo; medidas corporais de consumidores não passam
  por esse endpoint.
- O script não coleta dados do cliente; o fluxo acontece dentro do iframe do
  uSize.
