import { createClient, type Client } from "@libsql/client";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

let client: Client | null = null;
let schemaPromise: Promise<void> | null = null;

export function databaseUrl(): string {
  const configured = process.env.TURSO_DATABASE_URL;
  if (configured) return configured;

  if (process.env.NODE_ENV !== "production") {
    return "file:./data/usize.db";
  }

  throw new Error(
    "TURSO_DATABASE_URL não configurada. Crie um banco no Turso e defina a variável de ambiente."
  );
}

export function getDb(): Client {
  if (client) return client;

  const url = databaseUrl();

  if (url.startsWith("file:")) {
    const filePath = resolve(process.cwd(), url.slice("file:".length));
    mkdirSync(dirname(filePath), { recursive: true });
    client = createClient({ url: `file:${filePath}` });
  } else {
    client = createClient({
      url,
      authToken: process.env.TURSO_AUTH_TOKEN,
    });
  }

  return client;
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
  `CREATE INDEX IF NOT EXISTS idx_accounts_mp ON accounts (mp_preapproval_id)`,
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

/** Used by the test suite to point at a fresh local database. */
export function resetDbForTests(): void {
  client = null;
  schemaPromise = null;
}
