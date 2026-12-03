import { neon } from "@neondatabase/serverless";

type NeonClient = ReturnType<typeof neon>;

let client: NeonClient | null = null;
let schemaPromise: Promise<void> | null = null;

/**
 * Aceita as variáveis que a integração Neon/Vercel costuma criar.
 * A URL pooled (`DATABASE_URL`) é a preferida para o driver HTTP.
 */
export function databaseUrl(): string {
  const configured =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.NEON_DATABASE_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING;

  if (configured) return configured;

  if (process.env.PGHOST && process.env.PGUSER && process.env.PGDATABASE) {
    const password = process.env.PGPASSWORD
      ? `:${encodeURIComponent(process.env.PGPASSWORD)}`
      : "";
    return `postgresql://${encodeURIComponent(process.env.PGUSER)}${password}@${process.env.PGHOST}/${process.env.PGDATABASE}?sslmode=require`;
  }

  throw new Error(
    "DATABASE_URL não configurada. Conecte um banco Neon/Postgres na Vercel e exponha a variável de ambiente."
  );
}

function neonClient(): NeonClient {
  if (!client) client = neon(databaseUrl());
  return client;
}

export function toPostgresPlaceholders(sql: string): string {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

export interface DbExecuteInput {
  sql: string;
  args?: unknown[];
}

export interface DbExecuteResult {
  rows: Record<string, unknown>[];
  rowsAffected: number;
}

async function execute({ sql, args = [] }: DbExecuteInput): Promise<DbExecuteResult> {
  const rows = (await neonClient().query(
    toPostgresPlaceholders(sql),
    args
  )) as Record<string, unknown>[];
  return { rows, rowsAffected: rows.length };
}

export function getDb() {
  return {
    execute,
    batch: async (statements: string[]) => {
      for (const statement of statements) {
        await execute({ sql: statement });
      }
    },
  };
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    email_normalized TEXT NOT NULL UNIQUE,
    store_name TEXT NOT NULL,
    store_url TEXT,
    plan_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    mp_preapproval_id TEXT,
    mp_init_point TEXT,
    current_period_end TEXT,
    grace_until TEXT,
    last_payment_status TEXT,
    api_key TEXT NOT NULL UNIQUE,
    welcome_sent_at TEXT,
    canceled_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `ALTER TABLE accounts ADD COLUMN IF NOT EXISTS mp_payment_id TEXT`,
  `ALTER TABLE accounts ADD COLUMN IF NOT EXISTS slug TEXT`,
  `CREATE INDEX IF NOT EXISTS idx_accounts_mp ON accounts (mp_preapproval_id)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_slug ON accounts (slug) WHERE slug IS NOT NULL`,
  `CREATE TABLE IF NOT EXISTS login_tokens (
    token_hash TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_login_tokens_account ON login_tokens (account_id)`,
  `CREATE TABLE IF NOT EXISTS measurement_tables (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tables_account ON measurement_tables (account_id)`,
  `CREATE TABLE IF NOT EXISTS webhook_events (
    id TEXT PRIMARY KEY,
    topic TEXT NOT NULL,
    payload TEXT NOT NULL,
    received_at TEXT NOT NULL
  )`,
];

export async function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = getDb()
      .batch(SCHEMA)
      .then(() => undefined)
      .catch((error) => {
        schemaPromise = null;
        throw error;
      });
  }
  return schemaPromise;
}

/** Used by tests/dev tooling to force a new client. */
export function resetDbForTests(): void {
  client = null;
  schemaPromise = null;
}
