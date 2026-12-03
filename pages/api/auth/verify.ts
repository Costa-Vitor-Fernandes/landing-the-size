import type { NextApiRequest, NextApiResponse } from "next";
import {
  CHECKOUT_COOKIE,
  SESSION_COOKIE,
  clearCookieHeader,
  cookieHeader,
  createSessionToken,
  hashToken,
  safeNextPath,
} from "@/lib/auth";
import { consumeLoginToken, findAccountById } from "@/lib/repo";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store, max-age=0");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Método não permitido." });
  }

  const token = typeof req.query.token === "string" ? req.query.token : "";
  const next = safeNextPath(req.query.next, "/painel");

  if (!token) {
    res.redirect(303, "/entrar?erro=link-invalido");
    return;
  }

  const accountId = await consumeLoginToken(hashToken(token));
  if (!accountId) {
    res.redirect(303, "/entrar?erro=link-expirado");
    return;
  }

  const account = await findAccountById(accountId);
  if (!account) {
    res.redirect(303, "/entrar?erro=conta");
    return;
  }

  const session = await createSessionToken(account.id);
  res.setHeader("Set-Cookie", [
    cookieHeader(SESSION_COOKIE, session, 60 * 60 * 24 * 30),
    clearCookieHeader(CHECKOUT_COOKIE),
  ]);

  res.redirect(303, next);
}
