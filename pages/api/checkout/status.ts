import type { NextApiRequest, NextApiResponse } from "next";
import {
  SESSION_COOKIE,
  cookieHeader,
  createSessionToken,
  getCheckoutAccountId,
  getSessionAccountId,
} from "@/lib/auth";
import { noStore } from "@/lib/http";
import { isMercadoPagoConfigured } from "@/lib/mercadopago";
import { findAccountById } from "@/lib/repo";
import {
  hasAccess,
  isMockPaymentsEnabled,
  syncAccountFromMercadoPago,
} from "@/lib/subscription";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore(res);

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Método não permitido." });
  }

  const sessionAccountId = await getSessionAccountId(req);
  const checkoutAccountId = sessionAccountId ? null : await getCheckoutAccountId(req);
  const accountId = sessionAccountId || checkoutAccountId;

  if (!accountId) {
    return res.status(401).json({ error: "Sessão não encontrada." });
  }

  let account = await findAccountById(accountId);
  if (!account) return res.status(404).json({ error: "Conta não encontrada." });

  if (
    account.status === "pending" &&
    account.mpPreapprovalId &&
    isMercadoPagoConfigured() &&
    !isMockPaymentsEnabled()
  ) {
    try {
      account = await syncAccountFromMercadoPago(account);
    } catch (error) {
      console.warn("[checkout/status] Não foi possível sincronizar com o Mercado Pago:", error);
    }
  }

  const access = hasAccess(account);

  if (!sessionAccountId && checkoutAccountId && access) {
    const session = await createSessionToken(account.id);
    res.setHeader("Set-Cookie", cookieHeader(SESSION_COOKIE, session, 60 * 60 * 24 * 30));
  }

  return res.status(200).json({
    status: account.status,
    hasAccess: access,
    planId: account.planId,
    storeName: account.storeName,
    currentPeriodEnd: account.currentPeriodEnd,
    authenticated: Boolean(sessionAccountId),
  });
}
