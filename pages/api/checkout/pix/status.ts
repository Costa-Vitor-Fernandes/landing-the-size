import type { NextApiRequest, NextApiResponse } from "next";
import {
  SESSION_COOKIE,
  cookieHeader,
  createSessionToken,
  getCheckoutAccountId,
  getSessionAccountId,
} from "@/lib/auth";
import { noStore } from "@/lib/http";
import { getPayment, isMercadoPagoConfigured } from "@/lib/mercadopago";
import { findAccountById } from "@/lib/repo";
import { hasAccess, syncPixPayment } from "@/lib/subscription";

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
    return res.status(401).json({ error: "Sessão de checkout não encontrada." });
  }

  const paymentId = typeof req.query.paymentId === "string" ? req.query.paymentId : "";
  if (!paymentId) return res.status(400).json({ error: "Pagamento inválido." });

  if (!isMercadoPagoConfigured()) {
    return res.status(503).json({ error: "Mercado Pago não configurado." });
  }

  try {
    const payment = await getPayment(paymentId);
    const ownerId =
      payment.external_reference ||
      (typeof payment.metadata?.account_id === "string" ? payment.metadata.account_id : "");

    if (ownerId !== accountId) {
      return res.status(403).json({ error: "Pagamento não pertence a esta conta." });
    }

    const account = await findAccountById(accountId);
    if (!account) return res.status(404).json({ error: "Conta não encontrada." });

    if (payment.status === "approved" || payment.status === "accredited") {
      const updated = await syncPixPayment(payment);
      if (!updated) return res.status(404).json({ error: "Conta não encontrada." });

      if (!sessionAccountId) {
        const session = await createSessionToken(updated.id);
        res.setHeader("Set-Cookie", cookieHeader(SESSION_COOKIE, session, 60 * 60 * 24 * 30));
      }

      return res.status(200).json({
        status: "approved",
        hasAccess: hasAccess(updated),
        planId: updated.planId,
        storeName: updated.storeName,
        currentPeriodEnd: updated.currentPeriodEnd,
        authenticated: true,
      });
    }

    if (payment.status) {
      await syncPixPayment(payment);
    }

    return res.status(200).json({
      status: payment.status || "pending",
      hasAccess: hasAccess(account),
      planId: account.planId,
      storeName: account.storeName,
      currentPeriodEnd: account.currentPeriodEnd,
      authenticated: Boolean(sessionAccountId),
    });
  } catch (error) {
    console.error("[checkout/pix/status] Erro:", error);
    return res.status(502).json({
      error: "Não foi possível consultar o Pix agora. Tente novamente.",
    });
  }
}
