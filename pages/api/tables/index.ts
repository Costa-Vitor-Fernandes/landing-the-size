import type { NextApiRequest, NextApiResponse } from "next";
import { noStore, methodNotAllowed, requireSameOrigin, requireSessionAccount } from "@/lib/http";
import { getPlan } from "@/lib/plans";
import { countTables, createTable, listTables } from "@/lib/repo";
import { hasAccess, planLimitReached } from "@/lib/subscription";
import { validateTableInput } from "@/lib/validation";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore(res);
  if (methodNotAllowed(req, res, ["GET", "POST"])) return;

  const account = await requireSessionAccount(req, res);
  if (!account) return;

  if (req.method === "GET") {
    const tables = await listTables(account.id);
    const plan = getPlan(account.planId);
    return res.status(200).json({
      tables,
      count: tables.length,
      limit: plan?.maxTables ?? null,
      hasAccess: hasAccess(account),
    });
  }

  if (!requireSameOrigin(req, res)) return;

  if (!hasAccess(account)) {
    return res.status(402).json({
      error: "Sua assinatura não está ativa. Finalize o pagamento para editar as tabelas.",
      status: account.status,
    });
  }

  const parsed = validateTableInput(req.body);
  if (!parsed.ok) return res.status(400).json({ error: parsed.error });

  const total = await countTables(account.id);
  if (planLimitReached(account, total)) {
    const plan = getPlan(account.planId);
    return res.status(402).json({
      error: `Seu plano ${plan?.name || ""} permite ${plan?.maxTables} modelagens. Faça upgrade para adicionar mais.`,
      limit: plan?.maxTables ?? null,
    });
  }

  const table = await createTable(account.id, parsed.value);
  return res.status(201).json({ table });
}
