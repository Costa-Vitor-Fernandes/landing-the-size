import type { NextApiRequest, NextApiResponse } from "next";
import {
  methodNotAllowed,
  noStore,
  requireSameOrigin,
  requireSessionAccount,
} from "@/lib/http";
import { isMercadoPagoConfigured } from "@/lib/mercadopago";
import { updateAccount } from "@/lib/repo";
import { cancelSubscription, accessUntil } from "@/lib/subscription";
import { sendCancellationNotification } from "@/lib/email";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore(res);
  if (methodNotAllowed(req, res, ["POST"])) return;

  const account = await requireSessionAccount(req, res);
  if (!account) return;
  if (!requireSameOrigin(req, res)) return;

  if (account.status === "canceled") {
    return res.status(200).json({
      ok: true,
      status: "canceled",
      accessUntil: accessUntil(account),
    });
  }

  if (account.mpPaymentId && !account.mpPreapprovalId) {
    return res.status(409).json({
      error: "Este acesso foi pago via Pix e não é uma assinatura recorrente. Não há cobrança futura para cancelar.",
    });
  }

  if (!account.mpPreapprovalId?.startsWith("mock_") && !isMercadoPagoConfigured()) {
    return res.status(503).json({
      error: "Não foi possível cancelar agora. Fale com o suporte.",
    });
  }

  try {
    const updated =
      account.mpPreapprovalId && !account.mpPreapprovalId.startsWith("mock_")
        ? await cancelSubscription(account)
        : (await updateAccount(account.id, {
            status: "canceled",
            canceledAt: new Date().toISOString(),
          })) || account;

    void sendCancellationNotification(updated);

    return res.status(200).json({
      ok: true,
      status: updated.status,
      accessUntil: accessUntil(updated),
    });
  } catch (error) {
    console.error("[subscription/cancel] Erro:", error);
    return res.status(502).json({
      error: "O Mercado Pago não confirmou o cancelamento. Tente novamente em instantes.",
    });
  }
}
