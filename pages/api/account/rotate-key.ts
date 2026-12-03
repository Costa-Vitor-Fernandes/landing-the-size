import type { NextApiRequest, NextApiResponse } from "next";
import {
  methodNotAllowed,
  noStore,
  requireSameOrigin,
  requireSessionAccount,
} from "@/lib/http";
import { rotateApiKey } from "@/lib/repo";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore(res);
  if (methodNotAllowed(req, res, ["POST"])) return;

  const account = await requireSessionAccount(req, res);
  if (!account) return;
  if (!requireSameOrigin(req, res)) return;

  const apiKey = await rotateApiKey(account.id);
  return res.status(200).json({ apiKey });
}
