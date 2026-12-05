# Tabelas de medidas: modelo, faixas e importação

## Modelo canônico

Uma tabela tem colunas (medidas) e tamanhos. Cada célula pode ser:

- **valor fixo**: a peça mede exatamente 80 cm;
- **faixa/limiar**: a peça serve quem tem entre 75 e 80 cm;
- **limite aberto**: `até 80` ou `80+`.

O editor salva as duas representações:

```json
{
  "version": 2,
  "unit": "cm",
  "columns": ["Busto", "Cintura"],
  "columnModes": { "Busto": "fixed", "Cintura": "range" },
  "sizes": [
    {
      "name": "P",
      "values": ["88", "70-74"],
      "measures": [
        { "kind": "fixed", "value": 88 },
        { "kind": "range", "min": 70, "max": 74 }
      ]
    }
  ]
}
```

- `values` é a representação de exibição usada pelo editor e por integrações antigas;
- `measures` é a representação estruturada que o app deve usar;
- `columnModes` é a preferência de entrada da coluna, não uma regra rígida;
- `version: 2` indica o contrato novo.

Tabelas antigas, que só têm `values`, são normalizadas na leitura. Um valor como
`70-74` vira `{ kind: "range", min: 70, max: 74 }` automaticamente.

## Entrada aceita

| Entrada | Resultado |
| --- | --- |
| `80` | fixo 80 |
| `80,5` | fixo 80.5 |
| `75-80` | faixa 75–80 |
| `80 a 75` | faixa 75–80 (ordem corrigida) |
| `até 80` | faixa sem mínimo |
| `80+` | faixa sem máximo |
| `80 cm` | fixo 80 |

O editor tem um seletor por coluna (`Valor fixo` / `Faixa / limiar`) que só altera
o placeholder e a intenção da coluna. O parser aceita os dois formatos em qualquer
célula.

## Importação de arquivos

`POST /api/import/table` é autenticado pela sessão do painel e aceita:

```json
{
  "kind": "csv" | "text" | "pdf",
  "text": "conteúdo de CSV/texto",
  "dataBase64": "base64 do PDF",
  "category": "Blusa / Camiseta"
}
```

- **CSV/TXT**: leitura direta do texto.
- **PDF**: extração de texto com `unpdf`; PDFs digitalizados precisam de OCR.
- **Imagem**: o navegador usa Tesseract.js via CDN para OCR e envia o texto.

O parser aceita os dois layouts comuns:

```text
Tamanho;Busto;Cintura
P;88;70-74
M;94;76-80
```

```text
Tamanho   P     M
Busto     88    94
Cintura   70-74 76-80
```

No segundo caso, os tamanhos estão em colunas; o importador transpõe para o
modelo canônico.

## Como o app deve ingerir

1. Buscar `GET /api/public/{slug}` ou `GET /api/tenant/me`.
2. Para cada tabela, usar `sizes[].measures` como fonte de verdade.
3. Para cada tamanho, comparar cada medida do cliente:
   - `fixed`: usar a medida da peça com a margem de conforto do algoritmo;
   - `range`: verificar se a medida do cliente está entre `min` e `max`.
4. `null` em `min`/`max` significa limite aberto.
5. `values` e `columnModes` servem para exibição e edição, não para o cálculo.

Exemplo de resposta pública:

```json
{
  "active": true,
  "tables": [
    {
      "name": "Camisetas",
      "category": "Blusa / Camiseta",
      "columns": ["Busto", "Cintura"],
      "columnModes": { "Busto": "fixed", "Cintura": "range" },
      "unit": "cm",
      "sizes": [
        {
          "name": "P",
          "values": ["88", "70-74"],
          "measures": [
            { "kind": "fixed", "value": 88 },
            { "kind": "range", "min": 70, "max": 74 }
          ]
        }
      ]
    }
  ]
}
```

## Limites

- até 12 colunas de medidas;
- até 30 tamanhos;
- valores em centímetros nesta versão;
- o importador não publica direto: ele preenche o editor para revisão.
