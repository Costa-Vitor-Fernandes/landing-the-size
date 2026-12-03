import type { NextApiRequest, NextApiResponse } from "next";
import {
  CHECKOUT_COOKIE,
  SESSION_COOKIE,
  cookieHeader,
  createCheckoutToken,
  createSessionToken,
  getBaseUrl,
  getRequestIp,
} from "@/lib/auth";
import { noStore, rateLimit, requireSameOrigin } from "@/lib/http";
import {
  cancelPreapproval,
  createPixPayment,
  isMercadoPagoConfigured,
  MercadoPagoError,
} from "@/lib/mercadopago";
import { getPlan } from "@/lib/plans";
import {
  createAccount,
  findAccountByEmail,
  updateAccount,
  type Account,
} from "@/lib/repo";
import {
  activateMockSubscription,
  hasAccess,
  isMockPaymentsEnabled,
  issueLoginLink,
} from "@/lib/subscription";
import { cleanStoreUrl, isValidEmail } from "@/lib/validation";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    await pixCheckoutHandler(req, res);
  } catch (error) {
    console.error("[checkout/pix] Falha não tratada:", error);
    if (!res.headersSent) {
      res.setHeader("Cache-Control", "no-store, max-age=0");
      res.status(503).json({
        error: "Não foi possível gerar o Pix agora. Tente novamente em instantes.",
      });
    }
  }
}

async function pixCheckoutHandler(req: NextApiRequest, res: NextApiResponse) {
  noStore(res);

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método não permitido." });
  }
  if (!requireSameOrigin(req, res)) return;

  const ip = getRequestIp(req);
  const limit = rateLimit(`pix:${ip}`, 6, 10 * 60 * 1000);
  if (!limit.ok) {
    res.setHeader("Retry-After", String(limit.retryAfter));
    return res.status(429).json({
      error: "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
    });
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const plan = getPlan(body.planId);
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const storeName = typeof body.storeName === "string" ? body.storeName.trim() : "";
  const storeUrl = cleanStoreUrl(body.storeUrl);

  if (!plan) return res.status(400).json({ error: "Escolha um plano válido." });
  if (!isValidEmail(email)) return res.status(400).json({ error: "Informe um e-mail válido." });
  if (storeName.length < 2 || storeName.length > 80) {
    return res.status(400).json({ error: "Informe o nome da sua loja." });
  }
  if (storeUrl === undefined) {
    return res.status(400).json({ error: "Informe uma URL de loja válida." });
  }
  if (body.consent !== true) {
    return res.status(400).json({ error: "É necessário aceitar os termos para continuar." });
  }

  let account: Account | null = await findAccountByEmail(email);

  if (account && (account.status === "active" || (account.status === "past_due" && hasAccess(account)))) {
    const login = await issueLoginLink(account);
    return res.status(200).json({
      alreadySubscribed: true,
      message: `Você já tem uma assinatura ativa. Enviamos um link de acesso para ${email}.`,
      devLink: process.env.NODE_ENV !== "production" && !process.env.RESEND_API_KEY ? login.link : undefined,
    });
  }

  if (account && (account.status === "past_due" || account.status === "paused")) {
    return res.status(409).json({
      error:
        "Sua assinatura está em atenção. Fale com contato@usize.app antes de gerar um novo Pix.",
    });
  }

  if (account && account.status === "pending" && account.mpPreapprovalId) {
    try {
      await cancelPreapproval(account.mpPreapprovalId);
    } catch (error) {
      if (!(error instanceof MercadoPagoError && error.status === 404)) {
        console.error("[checkout/pix] Falha ao cancelar preapproval pendente:", error);
        return res.status(502).json({
          error: "Não conseguimos mudar a forma de pagamento agora. Tente novamente.",
        });
      }
    }
    account =
      (await updateAccount(account.id, { mpPreapprovalId: null, mpInitPoint: null })) || account;
  }

  if (account) {
    account = await updateAccount(account.id, {
      storeName,
      storeUrl: storeUrl || null,
      planId: plan.id,
    });
  } else {
    try {
      account = await createAccount({
        email,
        storeName,
        storeUrl: storeUrl || null,
        planId: plan.id,
      });
    } catch (error) {
      account = await findAccountByEmail(email);
      if (!account) throw error;
    }
  }

  if (!account) {
    return res.status(500).json({ error: "Não foi possível criar sua conta." });
  }

  if (isMockPaymentsEnabled()) {
    account = await activateMockSubscription(account);
    const token = await createSessionToken(account.id);
    res.setHeader("Set-Cookie", cookieHeader(SESSION_COOKIE, token, 60 * 60 * 24 * 30));
    return res.status(200).json({ redirectUrl: "/painel?bemvindo=1", mock: true });
  }

  if (!isMercadoPagoConfigured()) {
    return res.status(503).json({
      error: "Pagamento via Pix ainda não configurado. Fale com contato@usize.app.",
    });
  }

  try {
    const pix = await createPixPayment({
      accountId: account.id,
      email: account.email,
      plan,
      baseUrl: getBaseUrl(),
    });

    account =
      (await updateAccount(account.id, {
        mpPaymentId: pix.id,
        lastPaymentStatus: "pix_pending",
        graceUntil: null,
        canceledAt: null,
      })) || account;

    const checkoutToken = await createCheckoutToken(account.id);
    res.setHeader("Set-Cookie", cookieHeader(CHECKOUT_COOKIE, checkoutToken, 60 * 60 * 2));

    return res.status(200).json({
      pix,
      planId: plan.id,
      storeName: account.storeName,
      email: account.email,
    });
  } catch (error) {
    console.error("[checkout/pix] Erro ao criar pagamento:", error);
    return res.status(502).json({
      error: "Não foi possível gerar o Pix agora. Tente novamente em instantes.",
    });
  }
}
