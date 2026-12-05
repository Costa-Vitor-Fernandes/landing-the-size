import type { NextApiRequest, NextApiResponse } from "next";
import { getPlan } from "@/lib/plans";
import { findAccountByApiKey, listTables } from "@/lib/repo";
import { hasAccess } from "@/lib/subscription";

function apiKeyFrom(req: NextApiRequest): string {
  const direct = req.headers["x-api-key"];
  if (typeof direct === "string" && direct.trim()) return direct.trim();
  const auth = req.headers.authorization;
  if (typeof auth === "string" && auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return "";
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Api-Key, Authorization");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "no-store, max-age=0");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET, OPTIONS");
    return res.status(405).json({ error: "Método não permitido." });
  }

  const key = apiKeyFrom(req);
  if (!key) return res.status(401).json({ error: "Informe a chave da loja (X-Api-Key)." });

  const account = await findAccountByApiKey(key);
  if (!account) return res.status(401).json({ error: "Chave inválida." });

  if (!hasAccess(account)) {
    return res.status(402).json({
      error: "Assinatura inativa.",
      status: account.status,
    });
  }

  const plan = getPlan(account.planId);
  const tables = await listTables(account.id);

  return res.status(200).json({
    account: {
      id: account.id,
      storeName: account.storeName,
      storeUrl: account.storeUrl,
      planId: account.planId,
      planName: plan?.name || account.planId,
      status: account.status,
      limits: {
        maxTables: plan?.maxTables ?? null,
        maxVisits: plan?.maxVisits ?? null,
      },
    },
    tables: tables.map((table) => ({
      id: table.id,
      name: table.name,
      category: table.category,
      columns: table.columns,
      columnModes: table.columnModes,
      unit: table.unit || "cm",
      sizes: table.sizes,
      updatedAt: table.updatedAt,
    })),
  });
}
