# uSize — Landing + SaaS

Landing e painel de assinatura do uSize, provador virtual para e-commerces de moda.
O cliente assina, paga no cartão via Mercado Pago e recebe acesso ao painel para
cadastrar tabelas de medidas. O e-commerce consome as tabelas pela API do tenant.

## Stack

- Next.js 15.5 (Pages Router), React 19, TypeScript
- Tailwind CSS 3.4
- Neon PostgreSQL (`@neondatabase/serverless`) para contas, assinaturas e tabelas
- SDK oficial `mercadopago` (Checkout Pro, preapproval recorrente e Pix avulso)
- Resend (links de acesso, contato e avisos)
- `jose` para sessão JWT assinada
- Deploy: Vercel

## Estrutura

```
pages/
  index.tsx                     landing
  assinar.tsx                   checkout (plano + dados + consentimento)
  obrigado.tsx                  polling do status real da assinatura
  entrar.tsx                    login por link mágico
  termos.tsx                    termos de uso
  politica-de-privacidade.tsx   LGPD
  painel/
    index.tsx                   visão geral e checklist
    medidas.tsx                 CRUD de tabelas (editor + CSV)
    integracao.tsx              chave da API, endpoint e exemplos
    assinatura.tsx              status e cancelamento
  api/
    checkout.ts                 cria conta + preapproval
    checkout/status.ts          status e liberação de sessão
    checkout/pix.ts             cria conta + cobrança Pix
    checkout/pix/status.ts      polling/ativação do Pix
    auth/{request-link,verify,logout}.ts
    tables/{index,[id]}.ts      CRUD autenticado
    account/{update,rotate-key}.ts
    subscription/cancel.ts
    tenant/me.ts                API pública por X-Api-Key
    public/[slug].ts            configuração pública da marca
    embed/[slug].ts             script de embed por marca
    import/table.ts             importa CSV/texto/PDF
    webhooks/mercadopago.ts     sincronização + validação HMAC
    sendEmail.tsx               contato LGPD
components/
  SiteHeader, SiteFooter, Brand, Icons
  PlanCard, DemoLauncher, SavingsCalculator, Faq, ContactForm
  PortalLayout, MeasurementEditor
lib/
  plans.ts          planos, preços e limites
  db.ts / repo.ts   Neon Postgres e repositório
  auth.ts           JWT, cookies, link mágico, base URL
  mercadopago.ts    SDK oficial, preapproval, Pix, pagamentos e webhook
  embed.ts          gerador do script de embed por marca
  slug.ts           slug público da marca
  tableImport.ts    parser de CSV/texto/PDF para tabelas
  pdfText.ts        extração de texto de PDF (unpdf)
  subscription.ts   hasAccess, sync, cancelamento, mock
  email.ts          templates Resend
  validation.ts     validação, CSV e sanitização
  page-auth.ts      guarda de SSR do painel
docs/SAAS.md        operação, configuração e runbook
docs/EMBED.md       guia de instalação por plataforma
docs/MEASUREMENTS.md modelo de medidas, faixas e importação
scripts/            CI, versionamento e ignore-build da Vercel
.github/workflows/  validação de PR, versão e release
```

## Regras

- Manter Pages Router (não migrar para App Router sem decisão explícita).
- Nunca liberar acesso apenas pelo redirect do checkout: confirmar via API do
  Mercado Pago (`/preapproval/:id`) ou webhook.
- Webhook sempre reconsulta o recurso no Mercado Pago; nunca confiar no corpo.
- Sessão e checkout usam cookies HttpOnly; não expor token no cliente.
- Links mágicos: hash SHA-256 no banco, uso único, 20 minutos.
- Medidas aceitam valor fixo (`80`) ou faixa (`75-80`, `até 80`, `80+`); o app
  deve consumir `sizes[].measures`, nunca só `values`.
- Importação de tabelas é sempre revisada no editor; CSV/texto, PDF (`unpdf`) e
  imagem (OCR no navegador) convergem para o mesmo modelo canônico.
- Formulários precisam de consentimento LGPD e link para a política.
- Não armazenar dados de cartão; o checkout é do Mercado Pago.
- Manter SEO/Open Graph/canonical na landing e `noindex` no painel/checkout.
- Responsivo de verdade; testar 390px e 1440px.
- Evitar novas dependências JS pesadas.

## Variáveis de ambiente

```
PUBLIC_BASE_URL=
NEXT_PUBLIC_SITE_URL=
AUTH_SECRET=
DATABASE_URL=postgresql://...
POSTGRES_URL=
MERCADOPAGO_ACCESS_TOKEN=
MERCADOPAGO_WEBHOOK_SECRET=
PAYMENTS_MOCK=1        # somente desenvolvimento/preview
USIZE_APP_URL=https://the-size-picker.vercel.app
RESEND_API_KEY=
EMAIL_FROM=
CONTACT_EMAIL=
```

## Scripts

- `npm run dev` — desenvolvimento
- `npm run build` — build de produção
- `npm run start` — produção
- `npm run lint` — ESLint
- `npm run typecheck` — TypeScript sem emitir
- `npm test` — testes de planos, validação, webhook, acesso e repositório
- `npm run version:next` — cálculo de versão do CI
- `npm run smoke:prod` — checa health e rotas da produção
- `npm run test:e2e -- URL` — E2E do editor de medidas (Playwright)

## CI

Os workflows em `.github/workflows/` são idênticos aos do projeto `the-size-picker`:

- `pr-validation.yml` — detecta mudanças só de docs/CI, valida título/commits
  (Conventional Commits), lint, typecheck, test e build;
- `pr-version-preview.yml` — calcula a próxima versão e alinha o `package.json` no PR;
- `release.yml` — cria tag e GitHub Release na `main`.

Não existe workflow de deploy: o deploy é feito pelo **Vercel GitHub App**, que já
está instalado globalmente. O `vercel.json` usa `scripts/vercel-ignore-build.mjs`
para ignorar builds docs/CI-only. Como o app da Vercel não lê GitHub Secrets, a
credencial `MERCADOPAGO_ACCESS_TOKEN` precisa estar nas variáveis de ambiente da
Vercel (Production e Preview).

## Observações

- Planos: Essencial R$ 79,90 (3 tabelas), Pro R$ 149,90 (ilimitado) e
  Escala R$ 249,90. Assinatura mensal, sem fidelidade.
- `PAYMENTS_MOCK=1` só funciona fora de produção; ativa a conta na hora.
- Sem `RESEND_API_KEY`, links são logados no console e `devLink` aparece no JSON
  apenas em desenvolvimento.
- `data/` fica no `.gitignore` e é reservado para arquivos locais de banco/importação.
- A API do tenant devolve `401` (chave), `402` (assinatura inativa) e cabeçalhos CORS.
- Runbook completo: `docs/SAAS.md`.
