import type { NextApiRequest, NextApiResponse } from "next";
import { getDb } from "@/lib/db";
import { isMercadoPagoConfigured } from "@/lib/mercadopago";

/**
 * Diagnóstico público e sem dados sensíveis para confirmar deploy e envs.
 * Não expõe chaves, conexão ou dados de contas.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store, max-age=0");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Método não permitido." });
  }

  let database = false;
  let databaseError: "missing_url" | "connection_failed" | null = null;
  try {
    await getDb().execute({ sql: "SELECT 1" });
    database = true;
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    databaseError = message.includes("DATABASE_URL")
      ? "missing_url"
      : "connection_failed";
    console.error("[health] banco indisponível:", error);
  }

  const mercadopago = isMercadoPagoConfigured();
  const authSecret = Boolean(process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 32);
  const email = Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
  const baseUrl = Boolean(
    process.env.PUBLIC_BASE_URL ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.VERCEL_PROJECT_PRODUCTION_URL
  );

  const checks = { database, mercadopago, authSecret, email, baseUrl };
  const ok = Object.values(checks).every(Boolean);

  return res.status(ok ? 200 : 503).json({
    ok,
    checks,
    databaseError,
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || null,
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV,
  });
}
