import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

import { PLANS, formatBRL, getPlan, isPlanId } from "../lib/plans";
import {
  cleanStoreUrl,
  displayMeasurementValue,
  isValidEmail,
  normalizeTableBody,
  parseMeasurementCsv,
  parseMeasurementValue,
  validateTableInput,
} from "../lib/validation";
import { verifyWebhookSignature } from "../lib/mercadopago";
import { hasAccess, nextPixPeriodEnd } from "../lib/subscription";
import { safeNextPath } from "../lib/auth";
import { toPostgresPlaceholders } from "../lib/db";
import { makeAccountSlug, slugify } from "../lib/slug";
import { parseMeasurementText } from "../lib/tableImport";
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
    mpPaymentId: null,
    mpInitPoint: null,
    slug: null,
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

test("converte placeholders ? para $n", () => {
  assert.equal(
    toPostgresPlaceholders("SELECT * FROM accounts WHERE email = ? AND plan_id = ?"),
    "SELECT * FROM accounts WHERE email = $1 AND plan_id = $2"
  );
  assert.equal(
    toPostgresPlaceholders("UPDATE accounts SET status = ?, updated_at = ? WHERE id = ?"),
    "UPDATE accounts SET status = $1, updated_at = $2 WHERE id = $3"
  );
});

test("Pix estende 30 dias a partir do fim vigente", () => {
  const now = Date.parse("2026-12-03T12:00:00.000Z");
  assert.equal(
    nextPixPeriodEnd("2026-12-20T12:00:00.000Z", now),
    "2027-01-19T12:00:00.000Z"
  );
  assert.equal(nextPixPeriodEnd(null, now), "2027-01-02T12:00:00.000Z");
  assert.equal(
    nextPixPeriodEnd("2020-01-01T00:00:00.000Z", now),
    "2027-01-02T12:00:00.000Z"
  );
});

test("slug de marca é estável, sem acentos e único pelo id", () => {
  assert.equal(slugify("Ateliê Maré"), "atelie-mare");
  assert.equal(
    makeAccountSlug("Ateliê Maré", "12345678-abcd-efgh"),
    "atelie-mare-123456"
  );
  assert.equal(makeAccountSlug("  ", "abcdef12"), "loja-abcdef");
});

test("medida aceita valor fixo, faixa e limites abertos", () => {
  const fixed = parseMeasurementValue("80");
  assert.equal(fixed.ok, true);
  if (fixed.ok) assert.deepEqual(fixed.value.value, { kind: "fixed", value: 80 });

  const range = parseMeasurementValue("75 a 80");
  assert.equal(range.ok, true);
  if (range.ok) assert.equal(range.value.display, "75-80");

  const reversed = parseMeasurementValue("80-75");
  assert.equal(reversed.ok, true);
  if (reversed.ok) {
    assert.equal(reversed.value.value?.kind, "range");
    assert.equal(reversed.value.value?.min, 75);
    assert.equal(reversed.value.value?.max, 80);
  }

  const max = parseMeasurementValue("até 80");
  assert.equal(max.ok, true);
  if (max.ok) assert.equal(displayMeasurementValue(max.value.value), "até 80");

  const min = parseMeasurementValue("80+");
  assert.equal(min.ok, true);
  if (min.ok) assert.equal(displayMeasurementValue(min.value.value), "80+");

  assert.equal(parseMeasurementValue("abc").ok, false);
});

test("tabela normaliza medidas antigas e novas para o app", () => {
  const oldBody = normalizeTableBody({
    columns: ["Busto", "Cintura"],
    sizes: [{ name: "P", values: ["88", "70-74"] }],
  });
  assert.equal(oldBody.version, 2);
  assert.equal(oldBody.columnModes?.Cintura, "range");
  assert.deepEqual(oldBody.sizes[0].measures, [
    { kind: "fixed", value: 88 },
    { kind: "range", min: 70, max: 74 },
  ]);

  const parsed = validateTableInput({
    name: "Tabela",
    category: "Blusa / Camiseta",
    columns: ["Busto", "Cintura"],
    columnModes: { Busto: "fixed", Cintura: "range" },
    sizes: [{ name: "P", values: ["88", "70-74"] }],
  });
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.value.body.columnModes?.Cintura, "range");
    assert.equal(parsed.value.body.sizes[0].measures?.[1]?.kind, "range");
  }
});

test("importa texto com tamanhos em linhas e em colunas", () => {
  const rows = parseMeasurementText(
    "Tamanho;Busto;Cintura\nP;88;70-74\nM;94;76-80",
    "Blusa / Camiseta"
  );
  assert.equal(rows.ok, true);
  if (rows.ok) {
    assert.deepEqual(rows.value.body.columns, ["Busto", "Cintura"]);
    assert.equal(rows.value.body.sizes.length, 2);
    assert.equal(rows.value.body.sizes[0].measures?.[1]?.kind, "range");
  }

  const columns = parseMeasurementText(
    "Tamanho P M\nBusto 88 94\nCintura 70-74 76-80",
    "Blusa / Camiseta"
  );
  assert.equal(columns.ok, true);
  if (columns.ok) {
    assert.deepEqual(columns.value.body.sizes.map((size) => size.name), ["P", "M"]);
    assert.equal(columns.value.body.sizes[1].measures?.[1]?.kind, "range");
  }
});
