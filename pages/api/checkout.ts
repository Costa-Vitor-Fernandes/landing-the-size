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
  createPendingPreapproval,
  getPreapproval,
  isMercadoPagoConfigured,
  MercadoPagoError,
  preapprovalCheckoutUrl,
  preapprovalPeriodEnd,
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
    await checkoutHandler(req, res);
  } catch (error) {
    console.error("[checkout] Falha não tratada:", error);
    if (!res.headersSent) {
      res.setHeader("Cache-Control", "no-store, max-age=0");
      res.status(503).json({
        error: "Serviço de assinatura indisponível no momento. Tente novamente em instantes.",
      });
    }
  }
}

async function checkoutHandler(req: NextApiRequest, res: NextApiResponse) {
  noStore(res);

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método não permitido." });
  }
  if (!requireSameOrigin(req, res)) return;

  const ip = getRequestIp(req);
  const limit = rateLimit(`checkout:${ip}`, 8, 10 * 60 * 1000);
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
    return res.status(400).json({ error: "É necessário aceitar os termos para assinar." });
  }

  let account: Account | null = await findAccountByEmail(email);

  if (account && (account.status === "active" || (account.status === "past_due" && hasAccess(account)))) {
    const login = await issueLoginLink(account);
    return res.status(200).json({
      alreadySubscribed: true,
      message: `Você já tem uma assinatura. Enviamos um link de acesso para ${email}.`,
      devLink: process.env.NODE_ENV !== "production" && !process.env.RESEND_API_KEY ? login.link : undefined,
    });
  }

  if (account && (account.status === "past_due" || account.status === "paused")) {
    return res.status(409).json({
      error:
        "Sua assinatura está em atenção. Fale com contato@usize.app para regularizar sem criar uma cobrança duplicada.",
    });
  }

  if (account && account.status === "pending" && account.mpPreapprovalId) {
    try {
      const existing = await getPreapproval(account.mpPreapprovalId);
      if (existing.status === "pending") {
        const existingAmount = Number(existing.auto_recurring?.transaction_amount);
        const existingCents = Number.isFinite(existingAmount) ? Math.round(existingAmount * 100) : null;
        const samePlan =
          account.planId === plan.id &&
          (existingCents === null || existingCents === plan.priceCents);

        if (samePlan) {
          const updated = await updateAccount(account.id, {
            storeName,
            storeUrl: storeUrl || null,
            planId: plan.id,
          });
          if (!updated) {
            return res.status(500).json({ error: "Não foi possível atualizar sua conta." });
          }
          account = updated;

          const url = preapprovalCheckoutUrl(existing);
          if (url) {
            const token = await createCheckoutToken(account.id);
            res.setHeader("Set-Cookie", cookieHeader(CHECKOUT_COOKIE, token, 60 * 60 * 2));
            return res.status(200).json({ redirectUrl: url, reused: true });
          }
          return res.status(502).json({
            error: "O Mercado Pago não retornou o link da assinatura pendente. Tente novamente em instantes.",
          });
        }

        // O plano mudou desde a tentativa anterior: cancela a assinatura pendente
        // antiga para não cobrar um valor diferente do escolhido agora.
        try {
          await cancelPreapproval(existing.id);
        } catch (error) {
          console.error("[checkout] Falha ao cancelar preapproval pendente antigo:", error);
          return res.status(502).json({
            error: "Não conseguimos atualizar o plano da assinatura pendente. Tente novamente em instantes.",
          });
        }
      }
      if (existing.status === "authorized") {
        const updated = await updateAccount(account.id, {
          status: "active",
          currentPeriodEnd: preapprovalPeriodEnd(existing) || account.currentPeriodEnd,
          lastPaymentStatus: "authorized",
        });
        if (updated) account = updated;
        const login = await issueLoginLink(account);
        return res.status(200).json({
          alreadySubscribed: true,
          message: `Sua assinatura já está ativa. Enviamos um link de acesso para ${email}.`,
          devLink: process.env.NODE_ENV !== "production" && !process.env.RESEND_API_KEY ? login.link : undefined,
        });
      }
    } catch (error) {
      if (error instanceof MercadoPagoError && error.status === 404) {
        // A assinatura antiga não existe mais no Mercado Pago; pode criar outra.
      } else {
        console.error("[checkout] Falha ao consultar assinatura pendente:", error);
        return res.status(502).json({
          error: "Não conseguimos consultar sua assinatura agora. Tente novamente em instantes.",
        });
      }
    }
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
      // Corrida entre duas requisições do mesmo comprador.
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
    return res.status(200).json({
      redirectUrl: "/painel?bemvindo=1",
      mock: true,
    });
  }

  if (!isMercadoPagoConfigured()) {
    return res.status(503).json({
      error: "Pagamentos ainda não configurados. Fale com a gente pelo formulário de contato.",
    });
  }

  try {
    const preapproval = await createPendingPreapproval({
      accountId: account.id,
      email: account.email,
      plan,
      baseUrl: getBaseUrl(),
    });
    const redirectUrl = preapprovalCheckoutUrl(preapproval);
    if (!redirectUrl) {
      throw new Error("Mercado Pago não retornou o link de pagamento.");
    }

    const checkoutAccount = await updateAccount(account.id, {
      status: "pending",
      mpPreapprovalId: preapproval.id,
      mpInitPoint: redirectUrl,
      planId: plan.id,
      graceUntil: null,
      canceledAt: null,
    });
    if (!checkoutAccount) throw new Error("Conta não encontrada ao salvar a assinatura.");

    const checkoutToken = await createCheckoutToken(checkoutAccount.id);
    res.setHeader("Set-Cookie", cookieHeader(CHECKOUT_COOKIE, checkoutToken, 60 * 60 * 2));

    return res.status(200).json({
      redirectUrl,
      plan: plan.id,
    });
  } catch (error) {
    console.error("[checkout] Erro ao criar assinatura:", error);
    if (error instanceof MercadoPagoError) {
      console.error("[checkout] Resposta do Mercado Pago:", error.status, error.body.slice(0, 1000));
    }
    return res.status(502).json({
      error: "Não foi possível iniciar o pagamento agora. Tente novamente em instantes.",
    });
  }
}
