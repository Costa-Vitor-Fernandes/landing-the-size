import type { NextApiRequest, NextApiResponse } from "next";
import {
  methodNotAllowed,
  noStore,
  requireSameOrigin,
  requireSessionAccount,
} from "@/lib/http";
import { deleteTable, getTable, updateTable } from "@/lib/repo";
import { hasAccess } from "@/lib/subscription";
import { validateTableInput } from "@/lib/validation";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore(res);
  if (methodNotAllowed(req, res, ["GET", "PUT", "DELETE"])) return;

  const account = await requireSessionAccount(req, res);
  if (!account) return;

  const id = typeof req.query.id === "string" ? req.query.id : "";
  if (!id) return res.status(400).json({ error: "Tabela inválida." });

  if (req.method === "GET") {
    const table = await getTable(account.id, id);
    if (!table) return res.status(404).json({ error: "Tabela não encontrada." });
    return res.status(200).json({ table });
  }

  if (!requireSameOrigin(req, res)) return;

  if (!hasAccess(account)) {
    return res.status(402).json({
      error: "Sua assinatura não está ativa.",
      status: account.status,
    });
  }

  const existing = await getTable(account.id, id);
  if (!existing) return res.status(404).json({ error: "Tabela não encontrada." });

  if (req.method === "DELETE") {
    await deleteTable(account.id, id);
    return res.status(200).json({ ok: true });
  }

  const parsed = validateTableInput(req.body);
  if (!parsed.ok) return res.status(400).json({ error: parsed.error });

  const table = await updateTable(account.id, id, parsed.value);
  return res.status(200).json({ table });
}
