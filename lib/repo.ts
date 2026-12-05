import { randomBytes, randomUUID } from "node:crypto";
import { ensureSchema, getDb } from "./db";
import type { PlanId } from "./plans";
import { makeAccountSlug } from "./slug";
import { normalizeTableBody } from "./validation";

export type AccountStatus = "pending" | "active" | "past_due" | "paused" | "canceled";

export interface Account {
  id: string;
  email: string;
  emailNormalized: string;
  storeName: string;
  storeUrl: string | null;
  slug: string | null;
  planId: PlanId;
  status: AccountStatus;
  mpPreapprovalId: string | null;
  mpPaymentId: string | null;
  mpInitPoint: string | null;
  currentPeriodEnd: string | null;
  graceUntil: string | null;
  lastPaymentStatus: string | null;
  apiKey: string;
  welcomeSentAt: string | null;
  canceledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type MeasurementKind = "fixed" | "range";

export interface MeasurementValue {
  kind: MeasurementKind;
  value?: number;
  min?: number | null;
  max?: number | null;
}

export interface MeasurementSize {
  name: string;
  values: string[];
  measures?: (MeasurementValue | null)[];
}

export interface MeasurementTableBody {
  columns: string[];
  sizes: MeasurementSize[];
  columnModes?: Record<string, MeasurementKind>;
  version?: 2;
  unit?: "cm";
}

export interface MeasurementTable extends MeasurementTableBody {
  id: string;
  accountId: string;
  name: string;
  category: string;
  createdAt: string;
  updatedAt: string;
}

type Row = Record<string, unknown>;

const ACCOUNT_COLUMNS = `id, email, email_normalized, store_name, store_url, slug, plan_id, status,
  mp_preapproval_id, mp_payment_id, mp_init_point, current_period_end, grace_until, last_payment_status,
  api_key, welcome_sent_at, canceled_at, created_at, updated_at`;

function text(value: unknown): string {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

function nullableText(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function toAccount(row: Row): Account {
  return {
    id: text(row.id),
    email: text(row.email),
    emailNormalized: text(row.email_normalized),
    storeName: text(row.store_name),
    storeUrl: nullableText(row.store_url),
    slug: nullableText(row.slug),
    planId: text(row.plan_id) as PlanId,
    status: text(row.status) as AccountStatus,
    mpPreapprovalId: nullableText(row.mp_preapproval_id),
    mpPaymentId: nullableText(row.mp_payment_id),
    mpInitPoint: nullableText(row.mp_init_point),
    currentPeriodEnd: nullableText(row.current_period_end),
    graceUntil: nullableText(row.grace_until),
    lastPaymentStatus: nullableText(row.last_payment_status),
    apiKey: text(row.api_key),
    welcomeSentAt: nullableText(row.welcome_sent_at),
    canceledAt: nullableText(row.canceled_at),
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

function toTable(row: Row): MeasurementTable {
  let body: MeasurementTableBody = { columns: [], sizes: [] };
  try {
    body = normalizeTableBody(JSON.parse(text(row.body)) as MeasurementTableBody);
  } catch {
    // A linha corrompida continua listada, mas sem dados.
  }
  return {
    id: text(row.id),
    accountId: text(row.account_id),
    name: text(row.name),
    category: text(row.category),
    columns: body.columns,
    sizes: body.sizes,
    columnModes: body.columnModes,
    version: body.version,
    unit: body.unit,
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function generateApiKey(): string {
  return `usize_${randomBytes(24).toString("hex")}`;
}

export function newId(): string {
  return randomUUID();
}

export async function findAccountByEmail(email: string): Promise<Account | null> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: `SELECT ${ACCOUNT_COLUMNS} FROM accounts WHERE email_normalized = ? LIMIT 1`,
    args: [normalizeEmail(email)],
  });
  return result.rows[0] ? toAccount(result.rows[0] as Row) : null;
}

export async function findAccountById(id: string): Promise<Account | null> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: `SELECT ${ACCOUNT_COLUMNS} FROM accounts WHERE id = ? LIMIT 1`,
    args: [id],
  });
  return result.rows[0] ? toAccount(result.rows[0] as Row) : null;
}

export async function findAccountByPreapprovalId(id: string): Promise<Account | null> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: `SELECT ${ACCOUNT_COLUMNS} FROM accounts WHERE mp_preapproval_id = ? LIMIT 1`,
    args: [id],
  });
  return result.rows[0] ? toAccount(result.rows[0] as Row) : null;
}

export async function findAccountByApiKey(apiKey: string): Promise<Account | null> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: `SELECT ${ACCOUNT_COLUMNS} FROM accounts WHERE api_key = ? LIMIT 1`,
    args: [apiKey],
  });
  return result.rows[0] ? toAccount(result.rows[0] as Row) : null;
}

export async function findAccountBySlug(slug: string): Promise<Account | null> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: `SELECT ${ACCOUNT_COLUMNS} FROM accounts WHERE slug = ? LIMIT 1`,
    args: [slug],
  });
  return result.rows[0] ? toAccount(result.rows[0] as Row) : null;
}

export async function createAccount(input: {
  email: string;
  storeName: string;
  storeUrl?: string | null;
  planId: PlanId;
}): Promise<Account> {
  await ensureSchema();
  const now = new Date().toISOString();
  const id = newId();
  const email = input.email.trim();
  const emailNormalized = normalizeEmail(email);
  const slug = makeAccountSlug(input.storeName, id);

  await getDb().execute({
    sql: `INSERT INTO accounts
      (id, email, email_normalized, store_name, store_url, slug, plan_id, status, api_key, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
    args: [
      id,
      email,
      emailNormalized,
      input.storeName.trim(),
      input.storeUrl?.trim() || null,
      slug,
      input.planId,
      generateApiKey(),
      now,
      now,
    ],
  });

  const account = await findAccountById(id);
  if (!account) throw new Error("Conta não criada");
  return account;
}

export type AccountPatch = Partial<{
  storeName: string;
  storeUrl: string | null;
  slug: string | null;
  planId: PlanId;
  status: AccountStatus;
  mpPreapprovalId: string | null;
  mpPaymentId: string | null;
  mpInitPoint: string | null;
  currentPeriodEnd: string | null;
  graceUntil: string | null;
  lastPaymentStatus: string | null;
  welcomeSentAt: string | null;
  canceledAt: string | null;
}>;

const PATCH_COLUMNS: Record<keyof AccountPatch, string> = {
  storeName: "store_name",
  storeUrl: "store_url",
  slug: "slug",
  planId: "plan_id",
  status: "status",
  mpPreapprovalId: "mp_preapproval_id",
  mpPaymentId: "mp_payment_id",
  mpInitPoint: "mp_init_point",
  currentPeriodEnd: "current_period_end",
  graceUntil: "grace_until",
  lastPaymentStatus: "last_payment_status",
  welcomeSentAt: "welcome_sent_at",
  canceledAt: "canceled_at",
};

export async function updateAccount(id: string, patch: AccountPatch): Promise<Account | null> {
  await ensureSchema();
  const entries = Object.entries(patch).filter(([, value]) => value !== undefined) as [
    keyof AccountPatch,
    string | null
  ][];

  if (entries.length > 0) {
    const set = entries.map(([key]) => `${PATCH_COLUMNS[key]} = ?`).join(", ");
    const args = entries.map(([, value]) => value) as (string | null)[];
    args.push(new Date().toISOString(), id);
    await getDb().execute({
      sql: `UPDATE accounts SET ${set}, updated_at = ? WHERE id = ?`,
      args,
    });
  }

  return findAccountById(id);
}

export async function rotateApiKey(accountId: string): Promise<string> {
  await ensureSchema();
  const apiKey = generateApiKey();
  await getDb().execute({
    sql: `UPDATE accounts SET api_key = ?, updated_at = ? WHERE id = ?`,
    args: [apiKey, new Date().toISOString(), accountId],
  });
  return apiKey;
}

export async function createLoginToken(
  accountId: string,
  tokenHash: string,
  expiresAt: string
): Promise<void> {
  await ensureSchema();
  await getDb().execute({
    sql: `INSERT INTO login_tokens (token_hash, account_id, expires_at, created_at)
      VALUES (?, ?, ?, ?)`,
    args: [tokenHash, accountId, expiresAt, new Date().toISOString()],
  });
}

export async function consumeLoginToken(tokenHash: string): Promise<string | null> {
  await ensureSchema();
  const now = new Date().toISOString();
  const result = await getDb().execute({
    sql: `UPDATE login_tokens SET used_at = ?
      WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?
      RETURNING account_id`,
    args: [now, tokenHash, now],
  });
  return result.rows[0] ? text((result.rows[0] as Row).account_id) : null;
}

export async function webhookEventExists(id: string): Promise<boolean> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: `SELECT 1 AS found FROM webhook_events WHERE id = ? LIMIT 1`,
    args: [id],
  });
  return result.rows.length > 0;
}

export async function upsertWebhookEvent(
  id: string,
  topic: string,
  payload: string
): Promise<boolean> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: `INSERT INTO webhook_events (id, topic, payload, received_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT (id) DO NOTHING
      RETURNING id`,
    args: [id, topic, payload, new Date().toISOString()],
  });
  return result.rowsAffected > 0;
}

export async function listTables(accountId: string): Promise<MeasurementTable[]> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: `SELECT * FROM measurement_tables WHERE account_id = ? ORDER BY updated_at DESC`,
    args: [accountId],
  });
  return result.rows.map((row) => toTable(row as Row));
}

export async function countTables(accountId: string): Promise<number> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: `SELECT COUNT(*) AS total FROM measurement_tables WHERE account_id = ?`,
    args: [accountId],
  });
  const row = result.rows[0] as Row | undefined;
  return row ? Number(row.total) || 0 : 0;
}

export async function getTable(
  accountId: string,
  tableId: string
): Promise<MeasurementTable | null> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: `SELECT * FROM measurement_tables WHERE id = ? AND account_id = ? LIMIT 1`,
    args: [tableId, accountId],
  });
  return result.rows[0] ? toTable(result.rows[0] as Row) : null;
}

export async function createTable(
  accountId: string,
  input: { name: string; category: string; body: MeasurementTableBody }
): Promise<MeasurementTable> {
  await ensureSchema();
  const id = newId();
  const now = new Date().toISOString();
  await getDb().execute({
    sql: `INSERT INTO measurement_tables
      (id, account_id, name, category, body, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [id, accountId, input.name.trim(), input.category.trim(), JSON.stringify(input.body), now, now],
  });
  const table = await getTable(accountId, id);
  if (!table) throw new Error("Tabela não criada");
  return table;
}

export async function updateTable(
  accountId: string,
  tableId: string,
  input: { name: string; category: string; body: MeasurementTableBody }
): Promise<MeasurementTable | null> {
  await ensureSchema();
  await getDb().execute({
    sql: `UPDATE measurement_tables
      SET name = ?, category = ?, body = ?, updated_at = ?
      WHERE id = ? AND account_id = ?`,
    args: [
      input.name.trim(),
      input.category.trim(),
      JSON.stringify(input.body),
      new Date().toISOString(),
      tableId,
      accountId,
    ],
  });
  return getTable(accountId, tableId);
}

export async function deleteTable(accountId: string, tableId: string): Promise<boolean> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: `DELETE FROM measurement_tables WHERE id = ? AND account_id = ? RETURNING id`,
    args: [tableId, accountId],
  });
  return result.rowsAffected > 0;
}
