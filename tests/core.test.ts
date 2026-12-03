import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const file = join(tmpdir(), `usize-unit-${process.pid}.db`);
for (const suffix of ["", "-shm", "-wal"]) rmSync(file + suffix, { force: true });
process.env.TURSO_DATABASE_URL = `file:${file}`;
process.env.AUTH_SECRET = "test-secret-0123456789abcdef0123456789abcdef";
(process.env as Record<string, string>).NODE_ENV = "test";

import { PLANS, formatBRL, getPlan, isPlanId } from "../lib/plans";
import {
  cleanStoreUrl,
  isValidEmail,
  parseMeasurementCsv,
  validateTableInput,
} from "../lib/validation";
import { verifyWebhookSignature } from "../lib/mercadopago";
import { hasAccess } from "../lib/subscription";
import { hashToken, safeNextPath } from "../lib/auth";
import {
  consumeLoginToken,
  countTables,
  createAccount,
  createLoginToken,
  createTable,
  findAccountByApiKey,
  findAccountByEmail,
  listTables,
  rotateApiKey,
  updateAccount,
  upsertWebhookEvent,
  webhookEventExists,
} from "../lib/repo";
import type { Account } from "../lib/repo";

function account(overrides: Partial<Account>): Account {
  const now = new Date().toISOString();
  return {
    id: "acc",
    email: "a@b.com",
    emailNormalized: "a@b.com",
    storeName: "Loja",
    storeUrl: null,
    planId: "pro",
    status: "active",
    mpPreapprovalId: null,
    mpInitPoint: null,
    currentPeriodEnd: null,
    graceUntil: null,
    lastPaymentStatus: null,
    apiKey: "key",
    welcomeSentAt: null,
    canceledAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

test("planos têm preço, limites e rótulos consistentes", () => {
  assert.equal(PLANS.essencial.priceCents, 7990);
  assert.equal(PLANS.essencial.maxTables, 3);
  assert.equal(PLANS.pro.maxTables, null);
  assert.equal(getPlan("escala")?.priceCents, 24990);
  assert.equal(getPlan("invalido"), null);
  assert.equal(isPlanId("pro"), true);
  assert.equal(formatBRL(14990).includes("149,90"), true);
});

test("validação de e-mail, loja e tabela", () => {
  assert.equal(isValidEmail("cliente@loja.com.br"), true);
  assert.equal(isValidEmail("invalido"), false);
  assert.equal(cleanStoreUrl("loja.com.br"), "https://loja.com.br");
  assert.equal(cleanStoreUrl("javascript:alert(1)"), undefined);

  const parsed = validateTableInput({
    name: "Camisetas",
    category: "Blusa / Camiseta",
    columns: ["Busto", "Cintura"],
    sizes: [{ name: "P", values: ["88", "70"] }],
  });
  assert.equal(parsed.ok, true);

  const duplicate = validateTableInput({
    name: "Camisetas",
    category: "Blusa / Camiseta",
    columns: ["Busto", "Busto"],
    sizes: [{ name: "P", values: ["88", "70"] }],
  });
  assert.equal(duplicate.ok, false);

  const csv = parseMeasurementCsv(
    "Tamanho;Busto;Cintura\nP;88;70\nM;94;76",
    "Blusa / Camiseta"
  );
  assert.equal(csv.ok, true);
  if (csv.ok) assert.equal(csv.value.body.sizes.length, 2);
});

test("assinatura do webhook usa o manifesto canônico", () => {
  const secret = "webhook-secret";
  const dataId = "pre-1";
  const requestId = "req-1";
  const ts = "1700000000";
  const v1 = createHmac("sha256", secret)
    .update(`id:${dataId};request-id:${requestId};ts:${ts};`)
    .digest("hex");

  assert.equal(
    verifyWebhookSignature({ signature: `ts=${ts},v1=${v1}`, requestId, dataId, secret }),
    true
  );
  assert.equal(
    verifyWebhookSignature({ signature: `ts=${ts},v1=${"0".repeat(64)}`, requestId, dataId, secret }),
    false
  );
  assert.equal(
    verifyWebhookSignature({ signature: `ts=${ts},v1=${v1}`, requestId, dataId, secret: undefined }),
    false
  );
});

test("regras de acesso por status e período", () => {
  const future = new Date(Date.now() + 86_400_000).toISOString();
  const past = new Date(Date.now() - 86_400_000).toISOString();

  assert.equal(hasAccess(account({ status: "active" })), true);
  assert.equal(hasAccess(account({ status: "pending" })), false);
  assert.equal(hasAccess(account({ status: "past_due", graceUntil: future })), true);
  assert.equal(hasAccess(account({ status: "past_due", graceUntil: past })), false);
  assert.equal(hasAccess(account({ status: "canceled", currentPeriodEnd: future })), true);
  assert.equal(hasAccess(account({ status: "canceled", currentPeriodEnd: past })), false);
});

test("next path bloqueia redirecionamento externo", () => {
  assert.equal(safeNextPath("/painel/medidas"), "/painel/medidas");
  assert.equal(safeNextPath("//evil.com"), "/painel");
  assert.equal(safeNextPath("/\\evil.com"), "/painel");
  assert.equal(safeNextPath("https://evil.com"), "/painel");
});

test("repositório cria conta, consome link uma vez e protege a chave", async () => {
  const created = await createAccount({
    email: "Teste@Loja.com",
    storeName: "Loja Teste",
    storeUrl: "https://loja-teste.com",
    planId: "essencial",
  });
  assert.equal(created.status, "pending");
  assert.equal(created.emailNormalized, "teste@loja.com");
  assert.match(created.apiKey, /^usize_/);

  const found = await findAccountByEmail("TESTE@loja.com");
  assert.equal(found?.id, created.id);

  const tokenHash = hashToken("token-unico");
  await createLoginToken(created.id, tokenHash, new Date(Date.now() + 60_000).toISOString());
  assert.equal(await consumeLoginToken(tokenHash), created.id);
  assert.equal(await consumeLoginToken(tokenHash), null);

  const table = await createTable(created.id, {
    name: "Camisetas",
    category: "Blusa / Camiseta",
    body: { columns: ["Busto"], sizes: [{ name: "P", values: ["88"] }] },
  });
  assert.equal(table.name, "Camisetas");
  assert.equal(await countTables(created.id), 1);
  assert.equal((await listTables(created.id)).length, 1);
  assert.equal((await findAccountByApiKey(created.apiKey))?.id, created.id);

  const rotated = await rotateApiKey(created.id);
  assert.notEqual(rotated, created.apiKey);
  assert.equal(await findAccountByApiKey(created.apiKey), null);
  assert.equal((await findAccountByApiKey(rotated))?.id, created.id);

  const updated = await updateAccount(created.id, { status: "active" });
  assert.equal(updated?.status, "active");

  assert.equal(await upsertWebhookEvent("evt-1", "test", "{}"), true);
  assert.equal(await upsertWebhookEvent("evt-1", "test", "{}"), false);
  assert.equal(await webhookEventExists("evt-1"), true);

  for (const suffix of ["", "-shm", "-wal"]) rmSync(file + suffix, { force: true });
});
