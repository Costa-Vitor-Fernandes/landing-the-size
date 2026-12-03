import { getBaseUrl } from "./auth";
import { sendLoginEmail, sendSubscriptionNotification } from "./email";
import {
  authorizedPaymentOutcome,
  cancelPreapproval,
  getPreapproval,
  mapPreapprovalStatus,
  preapprovalPeriodEnd,
  type MPAuthorizedPayment,
  type MPPayment,
  type MPPreapproval,
} from "./mercadopago";
import { getPlan } from "./plans";
import {
  findAccountByEmail,
  findAccountById,
  findAccountByPreapprovalId,
  updateAccount,
  type Account,
} from "./repo";
import { newLoginToken } from "./auth";
import { createLoginToken } from "./repo";

export function isMockPaymentsEnabled(): boolean {
  const allowedEnvironment =
    process.env.NODE_ENV !== "production" || process.env.VERCEL_ENV === "preview";
  return process.env.PAYMENTS_MOCK === "1" && allowedEnvironment;
}

export function hasAccess(account: Account): boolean {
  const now = Date.now();
  switch (account.status) {
    case "active":
      return true;
    case "canceled":
      return Boolean(account.currentPeriodEnd && Date.parse(account.currentPeriodEnd) > now);
    case "past_due":
      return Boolean(account.graceUntil && Date.parse(account.graceUntil) > now);
    default:
      return false;
  }
}

export function accessUntil(account: Account): string | null {
  if (account.status === "canceled") return account.currentPeriodEnd;
  if (account.status === "past_due") return account.graceUntil;
  return account.currentPeriodEnd;
}

export async function issueLoginLink(
  account: Account,
  next = "/painel",
  welcome = false
): Promise<{ sent: boolean; link: string; error?: string }> {
  const token = newLoginToken();
  const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString();
  await createLoginToken(account.id, token.hash, expiresAt);
  return sendLoginEmail(account, token.raw, next, welcome);
}

async function resolvePreapprovalAccount(preapproval: MPPreapproval): Promise<Account | null> {
  if (preapproval.external_reference) {
    const byReference = await findAccountById(preapproval.external_reference);
    if (byReference) return byReference;
  }
  return findAccountByPreapprovalId(preapproval.id);
}

export async function syncPreapproval(preapproval: MPPreapproval): Promise<Account | null> {
  const account = await resolvePreapprovalAccount(preapproval);
  if (!account) return null;

  const status = mapPreapprovalStatus(preapproval.status);
  const patch: Parameters<typeof updateAccount>[1] = {
    status,
    mpPreapprovalId: preapproval.id,
    mpInitPoint: preapproval.init_point || account.mpInitPoint,
    currentPeriodEnd: preapprovalPeriodEnd(preapproval) || account.currentPeriodEnd,
  };

  if (status === "active") {
    patch.graceUntil = null;
    patch.canceledAt = null;
    patch.lastPaymentStatus = "authorized";
  }
  if (status === "canceled" && !account.canceledAt) {
    patch.canceledAt = new Date().toISOString();
  }

  let updated = await updateAccount(account.id, patch);
  if (!updated) return null;

  if (updated.status === "active" && !updated.welcomeSentAt) {
    const login = await issueLoginLink(updated, "/painel/medidas", true);
    if (login.sent || !process.env.RESEND_API_KEY) {
      updated = (await updateAccount(updated.id, { welcomeSentAt: new Date().toISOString() })) || updated;
    }
    void sendSubscriptionNotification(updated);
  }

  return updated;
}

export async function syncAccountFromMercadoPago(account: Account): Promise<Account> {
  if (!account.mpPreapprovalId) return account;
  const preapproval = await getPreapproval(account.mpPreapprovalId);
  const synced = await syncPreapproval(preapproval);
  return synced || account;
}

export const PIX_ACCESS_DAYS = 30;

export function nextPixPeriodEnd(currentPeriodEnd: string | null, now = Date.now()): string {
  const current = currentPeriodEnd ? Date.parse(currentPeriodEnd) : NaN;
  const base = Number.isFinite(current) && current > now ? current : now;
  return new Date(base + PIX_ACCESS_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

/**
 * Pix é pagamento avulso: libera 30 dias de acesso e não renova sozinho.
 * O mesmo payment id pode chegar por webhook e por polling; a checagem de
 * mpPaymentId evita estender o período duas vezes.
 */
export async function syncPixPayment(payment: MPPayment): Promise<Account | null> {
  const accountId =
    payment.external_reference ||
    (typeof payment.metadata?.account_id === "string" ? payment.metadata.account_id : "");
  if (!accountId) return null;

  const account = await findAccountById(accountId);
  if (!account) return null;

  const paymentId = String(payment.id);
  const status = (payment.status || "").toLowerCase();

  if (status === "approved" || status === "accredited") {
    if (
      account.status === "active" &&
      account.mpPaymentId === paymentId &&
      account.lastPaymentStatus === "pix_approved"
    ) {
      return account;
    }

    let updated = await updateAccount(account.id, {
      status: "active",
      currentPeriodEnd: nextPixPeriodEnd(account.currentPeriodEnd),
      mpPaymentId: paymentId,
      mpPreapprovalId: null,
      mpInitPoint: null,
      lastPaymentStatus: "pix_approved",
      graceUntil: null,
      canceledAt: null,
    });
    if (!updated) return null;

    if (!updated.welcomeSentAt) {
      const login = await issueLoginLink(updated, "/painel/medidas", true);
      if (login.sent || !process.env.RESEND_API_KEY) {
        updated =
          (await updateAccount(updated.id, { welcomeSentAt: new Date().toISOString() })) ||
          updated;
      }
      void sendSubscriptionNotification(updated);
    }

    return updated;
  }

  if (
    ["rejected", "cancelled", "canceled", "refunded", "charged_back", "failed"].includes(status)
  ) {
    return updateAccount(account.id, { lastPaymentStatus: status });
  }

  return updateAccount(account.id, { lastPaymentStatus: status || "pix_pending" });
}

export async function syncAuthorizedPayment(
  payment: MPAuthorizedPayment
): Promise<Account | null> {
  if (!payment.preapproval_id) return null;
  const account = await findAccountByPreapprovalId(payment.preapproval_id);
  if (!account) return null;

  const { outcome, statusDetail } = authorizedPaymentOutcome(payment);
  if (outcome === "approved") {
    const preapproval = await getPreapproval(payment.preapproval_id);
    return syncPreapproval(preapproval);
  }

  if (outcome === "rejected") {
    if (account.status === "canceled" || account.status === "paused") return account;
    return updateAccount(account.id, {
      status: "past_due",
      lastPaymentStatus: statusDetail || "rejected",
      graceUntil: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    });
  }

  return updateAccount(account.id, {
    lastPaymentStatus: statusDetail || "pending",
  });
}

export async function cancelSubscription(account: Account): Promise<Account> {
  if (!account.mpPreapprovalId) {
    return (
      (await updateAccount(account.id, {
        status: "canceled",
        canceledAt: new Date().toISOString(),
      })) || account
    );
  }

  const preapproval = await cancelPreapproval(account.mpPreapprovalId);
  const synced = await syncPreapproval(preapproval);
  return synced || account;
}

export async function activateMockSubscription(account: Account): Promise<Account> {
  if (!isMockPaymentsEnabled()) {
    throw new Error("Pagamentos simulados estão desativados");
  }
  const plan = getPlan(account.planId);
  const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  return (
    (await updateAccount(account.id, {
      status: "active",
      mpPreapprovalId: `mock_${account.id.slice(0, 8)}`,
      currentPeriodEnd: periodEnd,
      lastPaymentStatus: "mock",
      graceUntil: null,
      canceledAt: null,
      welcomeSentAt: new Date().toISOString(),
    })) || account
  );
}

export function planLimitReached(account: Account, tableCount: number): boolean {
  const plan = getPlan(account.planId);
  if (!plan || plan.maxTables === null) return false;
  return tableCount >= plan.maxTables;
}

/**
 * Garante que a conta existe para o e-mail e devolve o link de pagamento.
 * A criação da assinatura em si fica na rota de checkout.
 */
export async function findOrCreateCheckoutAccount(input: {
  email: string;
  storeName: string;
  storeUrl?: string | null;
  planId: Account["planId"];
}): Promise<Account> {
  const existing = await findAccountByEmail(input.email);
  if (existing) {
    const updated = await updateAccount(existing.id, {
      storeName: input.storeName,
      storeUrl: input.storeUrl || null,
      planId: input.planId,
    });
    return updated || existing;
  }
  const { createAccount } = await import("./repo");
  return createAccount(input);
}

export function checkoutBaseUrl(): string {
  return getBaseUrl();
}
