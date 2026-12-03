import type { NextApiRequest, NextApiResponse } from "next";
import { noStore } from "@/lib/http";
import {
  getAuthorizedPayment,
  getPayment,
  getPreapproval,
  MercadoPagoError,
  verifyWebhookSignature,
} from "@/lib/mercadopago";
import { upsertWebhookEvent, webhookEventExists } from "@/lib/repo";
import { syncAuthorizedPayment, syncPixPayment, syncPreapproval } from "@/lib/subscription";

function firstString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
  }
  return "";
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore(res);

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método não permitido." });
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const data = (body.data || {}) as Record<string, unknown>;

  const topic = firstString(req.query.type, body.type, body.topic, req.query.topic);
  const dataId = firstString(
    req.query["data.id"],
    data.id,
    body.resource,
    req.query.id
  );

  if (!topic || !dataId) {
    return res.status(400).json({ error: "Notificação sem tipo ou identificador." });
  }

  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  const signature = typeof req.headers["x-signature"] === "string" ? req.headers["x-signature"] : undefined;
  const requestId = typeof req.headers["x-request-id"] === "string" ? req.headers["x-request-id"] : undefined;

  if (secret) {
    const valid = verifyWebhookSignature({ signature, requestId, dataId, secret });
    if (!valid) {
      console.warn("[webhook] Assinatura inválida para", topic, dataId);
      return res.status(401).json({ error: "Assinatura inválida." });
    }
  } else {
    console.warn("[webhook] MERCADOPAGO_WEBHOOK_SECRET não configurado; valide a assinatura antes de produção.");
  }

  const eventId = firstString(body.id)
    ? `mp:${firstString(body.id)}`
    : `${topic}:${dataId}:${firstString(body.action)}`;

  if (await webhookEventExists(eventId)) {
    return res.status(200).json({ ok: true, duplicate: true });
  }

  try {
    if (topic === "subscription_preapproval") {
      const preapproval = await getPreapproval(dataId);
      await syncPreapproval(preapproval);
    } else if (topic === "subscription_authorized_payment") {
      const payment = await getAuthorizedPayment(dataId);
      await syncAuthorizedPayment(payment);
    } else if (topic === "payment") {
      const payment = await getPayment(dataId);
      if (payment.preapproval_id) {
        await syncAuthorizedPayment({
          id: payment.id,
          preapproval_id: payment.preapproval_id,
          status: payment.status,
          status_detail: payment.status_detail,
        });
      } else {
        await syncPixPayment(payment);
      }
    } else {
      // Tópicos que não afetam assinaturas (ex.: plano) são confirmados e ignorados.
      await upsertWebhookEvent(eventId, topic, JSON.stringify(body));
      return res.status(200).json({ ok: true, ignored: topic });
    }

    await upsertWebhookEvent(eventId, topic, JSON.stringify(body));
    return res.status(200).json({ ok: true });
  } catch (error) {
    if (error instanceof MercadoPagoError && error.status === 404) {
      // Recurso removido do Mercado Pago: confirma para evitar retentativas infinitas.
      await upsertWebhookEvent(eventId, topic, JSON.stringify(body));
      return res.status(200).json({ ok: true, missing: true });
    }
    console.error("[webhook] Falha ao processar notificação:", topic, dataId, error);
    return res.status(500).json({ error: "Falha ao processar notificação." });
  }
}
