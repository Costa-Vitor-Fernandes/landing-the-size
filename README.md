# uSize

Landing page e painel SaaS do uSize — provador virtual para e-commerce de moda.

O cliente assina um plano, paga no cartão via Mercado Pago Checkout Pro, recebe
acesso por link mágico e cadastra as tabelas de medidas da loja. O e-commerce
consome essas tabelas pela API do tenant.

## Stack

- Next.js 15 (Pages Router), React 19, TypeScript
- Tailwind CSS
- Neon PostgreSQL (contas, assinaturas e tabelas)
- SDK oficial `mercadopago` (cartão recorrente e Pix avulso)
- Embed por marca com auto-detecção de produto (JSON-LD/Open Graph)
- Resend (links de acesso e contato)
- Deploy na Vercel

## Rodando local

```bash
cp .env.example .env.local
# Preencha AUTH_SECRET; para testar sem Mercado Pago, mantenha PAYMENTS_MOCK=1
npm install
npm run dev
```

Abra <http://localhost:3000>. O fluxo completo de assinatura em modo simulado
está disponível em `/assinar`.

## Scripts

```bash
npm run dev     # desenvolvimento
npm run build   # build de produção
npm run start   # produção
npm run lint    # ESLint
npm run typecheck # TypeScript
npm test        # testes unitários (tsx + node:test)
npm run version:next # versão usada pelo CI
npm run smoke:prod  # checa saúde e rotas da produção
npm run test:e2e -- URL # E2E do editor (Playwright + Chromium)
```

O E2E de medidas usa o preview com `PAYMENTS_MOCK=1`:

```bash
npm run test:e2e -- https://seu-preview.vercel.app
```

Ele ativa uma conta de teste, cria uma tabela com valor fixo e faixa, valida a
persistência via API e importa um CSV pela interface.

## Documentação

O guia de pagamentos, provisionamento, API, runbook e checklist de produção está
em [`docs/SAAS.md`](docs/SAAS.md).

- [`docs/EMBED.md`](docs/EMBED.md) — instalação por plataforma
- [`docs/MEASUREMENTS.md`](docs/MEASUREMENTS.md) — valores fixos, faixas e importação

## CI

Os workflows em `.github/workflows/` são idênticos aos do `the-size-picker`:

- validação de PR com Conventional Commits, lint, typecheck, testes e build;
- preview de versão e alinhamento do `package.json`;
- criação de tag/GitHub Release na `main`.

Não há workflow de deploy: quem publica é o **Vercel GitHub App**, já instalado.
Por isso `MERCADOPAGO_ACCESS_TOKEN` (e `MERCADOPAGO_WEBHOOK_SECRET`) deve ser
configurada nas variáveis de ambiente da Vercel, em Production e Preview.
GitHub Secrets servem para os checks do CI, não para o runtime da Vercel.

## Estrutura

```
pages/
  index.tsx                 landing
  assinar.tsx               checkout (cartão ou Pix)
  obrigado.tsx              confirmação/polling
  entrar.tsx                link mágico
  painel/                   visão geral, medidas, integração, assinatura
  api/                      checkout, auth, tabelas, webhook, tenant, embed
components/                 UI da landing e do painel
lib/
  plans.ts                  planos e preços
  db.ts / repo.ts           Neon Postgres e repositório
  auth.ts                   JWT, cookies e links mágicos
  mercadopago.ts            SDK oficial, assinatura e webhook
  embed.ts                  script de embed por marca
  slug.ts                   slug público da marca
  subscription.ts           regras de acesso e sincronização
  email.ts                  e-mails transacionais
  validation.ts             validação e CSV
docs/SAAS.md                operação do SaaS
scripts/                    CI e versionamento
.github/workflows/          CI de PR, versão e release
```

## Segurança e LGPD

- Sessão em cookie HttpOnly assinado; links mágicos de uso único e 20 minutos.
- Nenhum dado de cartão passa pelo uSize.
- Formulários com consentimento e link para a política de privacidade.
- Chave da API por loja, com rotação pelo painel.
