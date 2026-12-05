import type { NextApiRequest, NextApiResponse } from "next";
import { findAccountBySlug, listTables } from "@/lib/repo";
import { hasAccess } from "@/lib/subscription";
import { getPlan } from "@/lib/plans";
import { isValidSlug } from "@/lib/slug";

/**
 * Configuração pública da marca para o embed do provador.
 * Não expõe e-mail, chave de API nem dados de cobrança.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "public, s-maxage=30, stale-while-revalidate=120");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET, OPTIONS");
    return res.status(405).json({ error: "Método não permitido." });
  }

  const slug = typeof req.query.slug === "string" ? req.query.slug : "";
  if (!isValidSlug(slug)) {
    return res.status(404).json({ error: "Marca não encontrada." });
  }

  const account = await findAccountBySlug(slug);
  if (!account) {
    return res.status(404).json({ error: "Marca não encontrada." });
  }

  const active = hasAccess(account);
  const plan = getPlan(account.planId);

  if (!active) {
    return res.status(200).json({
      active: false,
      brand: {
        slug: account.slug,
        name: account.storeName,
        status: account.status,
      },
    });
  }

  const tables = await listTables(account.id);

  return res.status(200).json({
    active: true,
    brand: {
      slug: account.slug,
      name: account.storeName,
      plan: plan?.name || account.planId,
      status: account.status,
    },
    categories: Array.from(new Set(tables.map((table) => table.category))),
    tables: tables.map((table) => ({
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
