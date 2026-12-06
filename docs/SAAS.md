# uSize SaaS — operação, pagamentos e integração

Documento de referência para a parte comercial do uSize: checkout, assinaturas,
provisionamento de lojas, painel e API de tabelas de medidas.

## 1. Visão geral

O uSize é vendido como assinatura mensal self-serve, com duas formas de pagamento:

- **Cartão recorrente** via Checkout Pro/preapproval.
- **Pix avulso** de 30 dias, sem renovação automática, com QR Code gerado na
  própria página de checkout.

- **Landing** (`/`) apresenta o produto e os planos.
- **Checkout** (`/assinar`) cria a conta e inicia cartão ou Pix no Mercado Pago.
- **Confirmação** (`/obrigado`) consulta o status real da assinatura no cartão.
- **Painel** (`/painel`) permite cadastrar tabelas, copiar a chave da loja e cancelar a assinatura.
- **API do tenant** (`/api/tenant/me`) entrega as tabelas para o app do provador.
- **Webhook** (`/api/webhooks/mercadopago`) mantém cartão e Pix sincronizados.

```
Cliente → /assinar → POST /api/checkout → Mercado Pago (init_point)
                                          │
                        ┌─────────────────┴─────────────────┐
                        │ webhook (preapproval/pagamento)    │ back_url (/obrigado)
                        ▼                                    ▼
                 /api/webhooks/mercadopago           GET /api/checkout/status
                        │                                    │
                        └──────────────► banco ◄─────────────┘
                                          │
                                   /painel + e-mail de acesso
```

## 2. Stack e custo

| Peça | Serviço | Observação |
| --- | --- | --- |
| Site/API | Vercel (Next.js Pages Router) | Plano Pro (~US$ 20/mês) para uso comercial |
| Banco | Neon PostgreSQL | Integração da Vercel; conexão via `DATABASE_URL` |
| E-mail | Resend | 3.000 e-mails/mês grátis; domínio verificado |
| Pagamento | SDK oficial `mercadopago` | Checkout Pro + preapproval recorrente |
| Sessão | JWT assinado (`jose`) | Cookie HttpOnly, 30 dias |

Custo fixo baixo: basicamente Vercel Pro + domínio. O restante é variável por venda.
Não há servidor de banco para administrar: o Neon é gerenciado.

### Por que Mercado Pago (e não Stripe agora)

- Conta já existente e experiência prévia com a API.
- Cartão nacional, parcelamento e Pix no checkout; público brasileiro.
- Checkout Pro resolve 3DS, PCI e antifraude; não tocamos em dados de cartão.
- Stripe Billing tem portal do cliente, dunning e proração melhores, mas exige nova
  conta, configuração fiscal e mais manutenção. Vale reavaliar quando o MRR justificar;
  a camada de assinatura está isolada em `lib/mercadopago.ts` (SDK oficial) e
  `lib/subscription.ts`.

## 3. Configuração do Mercado Pago

1. Crie/abra uma aplicação em <https://www.mercadopago.com.br/developers/panel>.
2. Copie o **Access Token** de produção (ou `TEST-...` para testes) para
   `MERCADOPAGO_ACCESS_TOKEN`.
3. Em **Webhooks**, cadastre a URL:
   `https://SEU_DOMINIO/api/webhooks/mercadopago`
4. Marque os eventos:
   - `subscription_preapproval` (mudanças na assinatura no cartão)
   - `subscription_authorized_payment` (cobranças recorrentes)
   - `payment` (necessário para Pix e útil para reembolsos/chargebacks)
5. Copie o **secret** da assinatura do webhook para `MERCADOPAGO_WEBHOOK_SECRET`.
6. Garanta que `PUBLIC_BASE_URL` seja o domínio HTTPS público. O `back_url` do
   checkout aponta para `/obrigado`.

O fluxo usado é **Checkout Pro com preapproval pendente**, implementado com o SDK
oficial `mercadopago`:

```ts
const preapproval = new PreApproval(config);
const response = await preapproval.create({
  body: {
    reason: "uSize Pro - assinatura mensal",
    external_reference: "<account_id>",
    payer_email: "cliente@loja.com",
    back_url: "https://SEU_DOMINIO/obrigado",
    status: "pending",
    auto_recurring: {
      frequency: 1,
      frequency_type: "months",
      transaction_amount: 149.9,
      currency_id: "BRL",
    },
  },
});
```

A resposta traz `id`, `init_point` e `sandbox_init_point`. O cliente é redirecionado
para o `init_point`; o status **não** é liberado pelo redirect. A liberação acontece
somente quando `/api/checkout/status` ou o webhook confirma `authorized` na API do
Mercado Pago.

> Webhooks sempre reconsultam o recurso na API (`GET /preapproval/:id` ou
> `GET /authorized_payments/:id`). O corpo da notificação nunca é fonte de verdade.

## 4. Pix (30 dias)

O Pix é um pagamento avulso, não uma assinatura recorrente:

- `POST /api/checkout/pix` cria a conta e um `Payment` com `payment_method_id: "pix"`;
- a API devolve `qr_code`, `qr_code_base64` e `ticket_url`;
- o modal em `/assinar` mostra o QR e consulta `/api/checkout/pix/status`;
- o webhook `payment` e o polling chamam `syncPixPayment`, que ativa a conta por
  30 dias a partir do fim vigente;
- o mesmo `payment.id` não estende o período duas vezes (`mp_payment_id`).

Pix não renova sozinho. No vencimento, o lojista precisa gerar outro Pix ou migrar
para o cartão recorrente.

## 5. Embed por marca

Cada conta tem um slug público (ex.: `atelie-mare-a1b2c3`) e ganha dois endpoints:

- `GET /api/embed/{slug}` — script JavaScript de uma linha para a loja;
- `GET /api/public/{slug}` — configuração pública (marcas, categorias e tabelas).

Instalação na loja:

```html
<script src="https://SEU_DOMINIO/api/embed/SUA-MARCA" async data-usize-embed></script>
```

O script só injeta o botão em páginas de produto, detecta imagem/categoria/produto
via JSON-LD, Open Graph, breadcrumb e seletores comuns, abre o provador em modal e
funciona com navegação SPA. Overrides opcionais: `data-category`, `data-image`,
`data-product-id`, `data-target`, `data-position`.

As tabelas retornadas incluem valores fixos e faixas normalizadas em
`sizes[].measures` (ver [`docs/MEASUREMENTS.md`](MEASUREMENTS.md)).

O endpoint público não exige a chave privada e retorna apenas dados de catálogo;
não retorna e-mail, chave de API ou cobrança. Guia completo: [`docs/EMBED.md`](EMBED.md).

## 6. Variáveis de ambiente

Copie `.env.example` para `.env.local` e preencha:

| Variável | Obrigatória em produção | Função |
| --- | --- | --- |
| `PUBLIC_BASE_URL` | sim | links de e-mail, retorno do checkout |
| `NEXT_PUBLIC_SITE_URL` | sim | canonical e Open Graph no build |
| `AUTH_SECRET` | sim | assina sessão e cookie de checkout (32+ chars) |
| `DATABASE_URL` | sim | URL pooled do Neon/Postgres na Vercel |
| `POSTGRES_URL` | alternativa | aceita se `DATABASE_URL` não existir |
| `MERCADOPAGO_ACCESS_TOKEN` | sim | API do Mercado Pago (SDK oficial) |
| `MERCADOPAGO_WEBHOOK_SECRET` | sim | valida assinatura do webhook |
| `PAYMENTS_MOCK` | **não** | `1` só em desenvolvimento/preview |
| `USIZE_APP_URL` | sim | URL do app do provador usado no iframe do embed |
| `RESEND_API_KEY` | sim | e-mails de acesso/contato |
| `EMAIL_FROM` | sim | remetente verificado no Resend |
| `CONTACT_EMAIL` | sim | recebe contatos e avisos de venda |

Gere o segredo com:

```bash
openssl rand -base64 32
```

> **GitHub x Vercel:** o deploy é feito pelo **Vercel GitHub App**. Ele não lê
> GitHub Secrets; portanto `MERCADOPAGO_ACCESS_TOKEN` e
> `MERCADOPAGO_WEBHOOK_SECRET` precisam estar nas variáveis de ambiente da Vercel
> (Production e Preview). Os workflows do GitHub Actions apenas validam PR,
> versão e release. Se você trocar para deploy via GitHub Actions, será preciso
> um workflow próprio com `VERCEL_TOKEN` e sincronização de env.

## 7. Banco de dados

Tabelas criadas automaticamente na primeira operação:

- `accounts` — loja, e-mail, plano, status, IDs do Mercado Pago, chave da API;
- `login_tokens` — hashes de links mágicos, uso único, 20 minutos;
- `measurement_tables` — tabelas por conta, corpo em JSON;
- `webhook_events` — deduplicação e auditoria de notificações.

Status de conta: `pending`, `active`, `past_due`, `paused`, `canceled`.
A função `hasAccess()` em `lib/subscription.ts` centraliza a regra:

- `active` → acesso;
- `past_due` → acesso durante a tolerância de 7 dias (`graceUntil`);
- `canceled` → acesso até `currentPeriodEnd`;
- `pending`/`paused` → sem edição.

### Banco Neon na Vercel

A Vercel cria/expõe a conexão quando você conecta o Neon em **Storage → Neon**.
Copie a variável `DATABASE_URL` (pooled) para o projeto, em Production e Preview.
O schema é criado automaticamente na primeira operação.

Se estiver rodando local, use a URL de um branch de desenvolvimento do Neon ou um
Postgres local:

```env
DATABASE_URL=postgresql://usuario:senha@host/banco?sslmode=require
```

As variáveis `POSTGRES_URL`, `NEON_DATABASE_URL` e `POSTGRES_URL_NON_POOLING`
também são aceitas como fallback.

## 8. Desenvolvimento local

```bash
cp .env.example .env.local
# Edite AUTH_SECRET e deixe PAYMENTS_MOCK=1

npm install
npm run dev
```

Com `PAYMENTS_MOCK=1` em desenvolvimento ou em **Preview** da Vercel:

- `/assinar` não chama o Mercado Pago;
- a conta é ativada na hora e a sessão é criada;
- o painel abre direto em `/painel?bemvindo=1`;
- aparece um aviso “Modo de teste (preview)” no painel.

Em produção o mock é ignorado. Para testar no preview sem cobrança, configure
`PAYMENTS_MOCK=1` apenas no ambiente **Preview** da Vercel e faça um deployment
de preview. O banco usado é o `DATABASE_URL` de Preview.

Sem `RESEND_API_KEY`, os links mágicos e e-mails são impressos no console e a API
devolve `devLink` no JSON (apenas em desenvolvimento). Para testar o fluxo real do
Mercado Pago localmente, use um túnel HTTPS (ngrok/cloudflared) e configure o webhook
com a URL pública.

## 9. Rotas

### Páginas

| Rota | Descrição |
| --- | --- |
| `/` | landing e planos |
| `/assinar?plano=pro` | checkout |
| `/obrigado` | polling do status da assinatura |
| `/entrar` | solicita link mágico |
| `/painel` | visão geral |
| `/painel/medidas` | CRUD de tabelas (editor + CSV) |
| `/painel/integracao` | chave, endpoint e exemplos |
| `/painel/assinatura` | status e cancelamento |
| `/termos`, `/politica-de-privacidade` | legal |

### APIs

| Método | Rota | Auth | Função |
| --- | --- | --- | --- |
| POST | `/api/checkout` | pública + rate limit | cria conta/preapproval de cartão |
| GET | `/api/checkout/status` | cookie de checkout/sessão | status real da assinatura no cartão |
| POST | `/api/checkout/pix` | pública + rate limit | cria conta e cobrança Pix |
| GET | `/api/checkout/pix/status` | cookie de checkout/sessão | consulta/ativa Pix |
| GET | `/api/public/:slug` | pública | configuração pública da marca |
| GET | `/api/embed/:slug` | pública | script de embed por marca |
| POST | `/api/import/table` | sessão | importa CSV/texto/PDF |
| POST | `/api/auth/request-link` | pública + rate limit | envia link mágico |
| GET | `/api/auth/verify?token=` | token | consome link e cria sessão |
| POST | `/api/auth/logout` | sessão | encerra sessão |
| POST | `/api/subscription/cancel` | sessão | cancela no MP e sincroniza |
| GET/POST | `/api/tables` | sessão | lista/cria tabelas |
| GET/PUT/DELETE | `/api/tables/:id` | sessão | lê/edita/exclui |
| POST | `/api/account/update` | sessão | nome/URL da loja |
| POST | `/api/account/rotate-key` | sessão | gira a chave da API |
| GET | `/api/tenant/me` | `X-Api-Key` | tabelas para o provador |
| POST | `/api/webhooks/mercadopago` | assinatura HMAC | sincroniza assinatura |
| POST | `/api/sendEmail` | pública + rate limit | contato/LGPD |

### Exemplo da API do tenant

```bash
curl https://SEU_DOMINIO/api/tenant/me \
  -H "X-Api-Key: usize_..."
```

Resposta (resumida):

```json
{
  "account": {
    "storeName": "Ateliê Maré",
    "planName": "Pro",
    "status": "active",
    "limits": { "maxTables": null, "maxVisits": 50000 }
  },
  "tables": [
    {
      "name": "Camisetas básicas",
      "category": "Blusa / Camiseta",
      "columns": ["Busto", "Cintura", "Quadril"],
      "sizes": [
        { "name": "P", "values": ["88", "70", "96"] },
        { "name": "M", "values": ["94", "76", "102"] }
      ]
    }
  ]
}
```

A API retorna `401` para chave inválida, `402` para assinatura inativa e
`Cache-Control: no-store`. Faça a chamada no servidor da loja e mantenha a chave
fora do navegador do consumidor final.

## 10. Runbook

### Cliente pagou e não recebeu acesso

1. Verifique se o webhook está configurado e se `MERCADOPAGO_WEBHOOK_SECRET` confere.
2. Consulte a conta:
   ```sql
   SELECT id, email, status, mp_preapproval_id, current_period_end
   FROM accounts WHERE email_normalized = 'cliente@loja.com';
   ```
3. Abra `/obrigado` no navegador do cliente ou peça para ele entrar em `/entrar`.
   O endpoint `/api/checkout/status` reconsulta a API do Mercado Pago.
4. Se o preapproval estiver `authorized`, o status será atualizado para `active` e o
   e-mail de boas-vindas é enviado uma única vez.

### Cancelamento

O cliente cancela em `/painel/assinatura`. A API chama `PUT /preapproval/:id` com
`status: "canceled"`, registra `canceledAt` e mantém o acesso até `currentPeriodEnd`.
O webhook confirma a mudança. Reembolsos são feitos manualmente no painel do
Mercado Pago.

### Falha de cobrança

`subscription_authorized_payment` com status rejeitado marca a conta como `past_due`
e cria `graceUntil` de 7 dias. Novas tentativas aprovadas reativam automaticamente.
Se o cliente não regularizar, a edição é bloqueada, mas os dados permanecem.

### Troca de plano

Ainda é manual (baixo volume): ajuste o valor da assinatura no Mercado Pago, atualize
`plan_id` da conta e avise o cliente. Quando houver volume, implementar troca via
`PUT /preapproval/:id` e proração.

### Recompra e cobrança duplicada

O checkout reutiliza uma assinatura `pending` existente e envia o link salvo, em vez
de criar outra. Contas `past_due` ou `paused` são bloqueadas com HTTP 409 e orientadas
ao suporte: recriar a assinatura nesses casos poderia gerar cobrança duplicada se a
antiga se recuperasse. Contas `canceled` podem assinar de novo normalmente.

## 11. Checklist de produção

- [ ] `AUTH_SECRET` forte e exclusivo
- [ ] `DATABASE_URL` do Neon configurada (Production e Preview)
- [ ] `MERCADOPAGO_ACCESS_TOKEN` na Vercel (Production e Preview)
- [ ] `MERCADOPAGO_WEBHOOK_SECRET` na Vercel (Production e Preview)
- [ ] Webhook cadastrado com os eventos de assinatura e secret configurado
- [ ] `PAYMENTS_MOCK` ausente ou `0`
- [ ] Domínio do Resend verificado; `EMAIL_FROM` e `CONTACT_EMAIL` corretos
- [ ] `PUBLIC_BASE_URL` com o domínio final (sem barra no fim)
- [ ] `NEXT_PUBLIC_SITE_URL` com o domínio final
- [ ] Teste completo com cartão real e reembolso do valor
- [ ] Teste de Pix real (QR + webhook/polling) e expiração
- [ ] Teste de cancelamento e de falha de pagamento (cartão recusado)
- [ ] Backup/export do Neon agendado
- [ ] Web Analytics e Speed Insights habilitados no painel da Vercel
- [ ] Política de privacidade e termos revisados juridicamente

## 12. Observabilidade

O site usa Vercel Web Analytics (pageviews, referrers e rotas) e Speed Insights
(Core Web Vitals), carregados em `pages/_app.tsx` apenas com `NODE_ENV=production`.
Ambos são cookieless e não identificam visitantes, então não exigem banner de
consentimento; a política de privacidade cita as métricas na seção de cookies.

Para ativar:

1. No projeto da Vercel, abra **Analytics** e clique em **Enable** (Web Analytics).
2. Abra **Speed Insights** e clique em **Enable**.
3. Faça um deploy novo — as telas de dados só aparecem depois do primeiro acesso.

Os eventos aparecem em `/api/health` também: `npm run smoke:prod` valida a rota.
Nada precisa ser configurado em variáveis de ambiente. Para acompanhar erros de
runtime (além de visitas e performance), o próximo passo seria Sentry; ainda não
está instalado.

## 13. Limitações conhecidas

- O link mágico é a única forma de acesso; não há senha nem 2FA.
- Pix é avulso (30 dias) e não renova automaticamente; o cartão é a única recorrência.
- Limite de visitas do plano ainda não é medido no app do provador; a API entrega o
  limite, mas o controle efetivo depende da integração.
- Não há portal do cliente do Mercado Pago; cartão é atualizado no checkout.
- Não há troca de plano self-service nem proração automática.
- Rate limit em memória: suficiente para uma instância, mas não distribuído. Para
  escala, usar Upstash Redis.
- Webhooks são a fonte de verdade para cobranças recorrentes; mantenha o endpoint
  público e monitore falhas.
