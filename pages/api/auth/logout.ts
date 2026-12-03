import type { NextApiRequest, NextApiResponse } from "next";
import {
  CHECKOUT_COOKIE,
  SESSION_COOKIE,
  clearCookieHeader,
} from "@/lib/auth";
import { noStore, requireSameOrigin } from "@/lib/http";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore(res);

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método não permitido." });
  }
  if (!requireSameOrigin(req, res)) return;

  res.setHeader("Set-Cookie", [
    clearCookieHeader(SESSION_COOKIE),
    clearCookieHeader(CHECKOUT_COOKIE),
  ]);
  return res.status(200).json({ ok: true });
}
