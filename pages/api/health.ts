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
  try {
    await getDb().execute("SELECT 1");
    database = true;
  } catch (error) {
    console.error("[health] banco indisponível:", error);
  }

  const mercadopago = isMercadoPagoConfigured();
  const ok = database && mercadopago;

  return res.status(ok ? 200 : 503).json({
    ok,
    checks: { database, mercadopago },
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || null,
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV,
  });
}
