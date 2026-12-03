import type { NextApiRequest, NextApiResponse } from "next";
import {
  methodNotAllowed,
  noStore,
  requireSameOrigin,
  requireSessionAccount,
} from "@/lib/http";
import { updateAccount } from "@/lib/repo";
import { cleanStoreUrl } from "@/lib/validation";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore(res);
  if (methodNotAllowed(req, res, ["POST"])) return;

  const account = await requireSessionAccount(req, res);
  if (!account) return;
  if (!requireSameOrigin(req, res)) return;

  const body = (req.body || {}) as Record<string, unknown>;
  const storeName = typeof body.storeName === "string" ? body.storeName.trim() : "";
  const storeUrl = cleanStoreUrl(body.storeUrl);

  if (storeName.length < 2 || storeName.length > 80) {
    return res.status(400).json({ error: "Informe o nome da loja." });
  }
  if (storeUrl === undefined) {
    return res.status(400).json({ error: "URL da loja inválida." });
  }

  const updated = await updateAccount(account.id, {
    storeName,
    storeUrl: storeUrl || null,
  });

  return res.status(200).json({ account: updated });
}
