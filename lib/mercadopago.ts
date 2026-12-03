import MercadoPagoConfig, {
  Invoice,
  MercadoPagoError as SDKError,
  Payment,
  PreApproval,
  WebhookSignatureValidator,
} from "mercadopago";
import { randomUUID } from "node:crypto";
import type { AccountStatus } from "./repo";
import type { Plan } from "./plans";

type SDKPreapprovalResponse = Awaited<ReturnType<PreApproval["create"]>>;

/**
 * Tradução do SDK oficial do Mercado Pago para os tipos que o restante do
 * SaaS usa. O SDK é inicializado de forma preguiçosa para que o build não
 * exija credenciais e para que o token possa ser trocado entre ambientes.
 */

export interface MPPreapproval {
  id: string;
  status: string;
  external_reference?: string | null;
  payer_email?: string | null;
  init_point?: string | null;
  sandbox_init_point?: string | null;
  next_payment_date?: string | null;
  auto_recurring?: {
    frequency?: number;
    frequency_type?: string;
    transaction_amount?: number;
    currency_id?: string;
    start_date?: string;
    end_date?: string | null;
  };
  summarized?: {
    last_charged_date?: string | null;
    last_charged_amount?: number | string | null;
    semaphore?: string | null;
  };
  date_created?: string;
  last_modified?: string;
}

export interface MPAuthorizedPayment {
  id: number | string;
  preapproval_id?: string | null;
  status?: string | null;
  status_detail?: string | null;
  payment?: {
    id?: number | string;
    status?: string | null;
    status_detail?: string | null;
  } | null;
}

export interface MPPayment {
  id: number | string;
  status?: string | null;
  status_detail?: string | null;
  preapproval_id?: string | null;
  external_reference?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface MPPixPayment {
  id: string;
  status: string;
  qrCode: string | null;
  qrCodeBase64: string | null;
  ticketUrl: string | null;
  expiresAt: string | null;
}

export class MercadoPagoError extends Error {
  status: number;
  body: string;

  constructor(message: string, status: number, body: string) {
    super(message);
    this.name = "MercadoPagoError";
    this.status = status;
    this.body = body;
  }
}

interface CachedSdkConfig {
  accessToken: string;
  config: MercadoPagoConfig;
}

let cachedSdkConfig: CachedSdkConfig | null = null;

export function isMercadoPagoConfigured(): boolean {
  return Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN);
}

function sdkConfig(): MercadoPagoConfig {
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!accessToken) {
    throw new MercadoPagoError("MERCADOPAGO_ACCESS_TOKEN não configurado", 500, "");
  }
  if (!cachedSdkConfig || cachedSdkConfig.accessToken !== accessToken) {
    cachedSdkConfig = {
      accessToken,
      config: new MercadoPagoConfig({
        accessToken,
        options: { timeout: 20_000 },
      }),
    };
  }
  return cachedSdkConfig.config;
}

function translateError(error: unknown): MercadoPagoError {
  if (error instanceof MercadoPagoError) return error;
  if (error instanceof SDKError) {
    return new MercadoPagoError(
      error.message || "Falha na API do Mercado Pago",
      error.status,
      error.error || ""
    );
  }
  return new MercadoPagoError(
    error instanceof Error ? error.message : "Falha de conexão com o Mercado Pago",
    0,
    error instanceof Error ? error.stack || "" : String(error)
  );
}

function fail(error: unknown): never {
  throw translateError(error);
}

export async function createPendingPreapproval(input: {
  accountId: string;
  email: string;
  plan: Plan;
  baseUrl: string;
}): Promise<MPPreapproval> {
  try {
    const preapproval = new PreApproval(sdkConfig());
    const response = await preapproval.create({
      body: {
        reason: `uSize ${input.plan.name} - assinatura mensal`,
        external_reference: input.accountId,
        payer_email: input.email,
        back_url: `${input.baseUrl}/obrigado`,
        status: "pending",
        auto_recurring: {
          frequency: 1,
          frequency_type: "months",
          transaction_amount: input.plan.priceCents / 100,
          currency_id: "BRL",
        },
      },
      requestOptions: {
        idempotencyKey: `usize-${input.accountId}-${input.plan.id}-${randomUUID()}`,
      },
    });
    return normalizePreapproval(response);
  } catch (error) {
    fail(error);
  }
}

export async function getPreapproval(id: string): Promise<MPPreapproval> {
  try {
    const preapproval = new PreApproval(sdkConfig());
    const response = await preapproval.get({ id });
    return normalizePreapproval(response);
  } catch (error) {
    fail(error);
  }
}

export async function cancelPreapproval(id: string): Promise<MPPreapproval> {
  try {
    const preapproval = new PreApproval(sdkConfig());
    await preapproval.update({ id, body: { status: "canceled" } });
    // O update devolve um payload reduzido; buscamos o recurso completo para
    // manter o mesmo contrato de `getPreapproval`.
    return await getPreapproval(id);
  } catch (error) {
    fail(error);
  }
}

export async function getAuthorizedPayment(id: string | number): Promise<MPAuthorizedPayment> {
  try {
    const invoice = new Invoice(sdkConfig());
    const response = await invoice.get({ id: String(id) });
    return {
      id: response.id || String(id),
      preapproval_id: response.preapproval_id || null,
      status: response.payment?.status || response.status || null,
      status_detail: response.payment?.status_detail || null,
      payment: response.payment
        ? {
            id: response.payment.id,
            status: response.payment.status,
            status_detail: response.payment.status_detail,
          }
        : null,
    };
  } catch (error) {
    fail(error);
  }
}

export async function getPayment(id: string | number): Promise<MPPayment> {
  try {
    const paymentClient = new Payment(sdkConfig());
    const response = await paymentClient.get({ id });
    const record = response as typeof response & {
      preapproval_id?: string | null;
      external_reference?: string | null;
      metadata?: Record<string, unknown> | null;
    };
    return {
      id: record.id ?? id,
      status: record.status ?? null,
      status_detail: record.status_detail ?? null,
      preapproval_id: record.preapproval_id ?? null,
      external_reference: record.external_reference ?? null,
      metadata: record.metadata ?? null,
    };
  } catch (error) {
    fail(error);
  }
}

export async function createPixPayment(input: {
  accountId: string;
  email: string;
  plan: Plan;
  baseUrl: string;
}): Promise<MPPixPayment> {
  try {
    const paymentClient = new Payment(sdkConfig());
    const response = await paymentClient.create({
      body: {
        transaction_amount: input.plan.priceCents / 100,
        description: `uSize ${input.plan.name} - 30 dias`,
        payment_method_id: "pix",
        external_reference: input.accountId,
        notification_url: `${input.baseUrl}/api/webhooks/mercadopago`,
        date_of_expiration: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        payer: { email: input.email },
        metadata: {
          kind: "pix",
          account_id: input.accountId,
          plan_id: input.plan.id,
        },
      },
      requestOptions: {
        idempotencyKey: `usize-pix-${input.accountId}-${randomUUID()}`,
      },
    });

    const data = response.point_of_interaction?.transaction_data;
    return {
      id: String(response.id || ""),
      status: response.status || "pending",
      qrCode: data?.qr_code || null,
      qrCodeBase64: data?.qr_code_base64 || null,
      ticketUrl: data?.ticket_url || null,
      expiresAt: response.date_of_expiration || null,
    };
  } catch (error) {
    fail(error);
  }
}

function normalizePreapproval(response: SDKPreapprovalResponse): MPPreapproval {
  const extended = response as SDKPreapprovalResponse & {
    sandbox_init_point?: string | null;
    auto_recurring?: {
      frequency?: number;
      frequency_type?: string;
      transaction_amount?: number;
      currency_id?: string;
      start_date?: string;
      end_date?: string | null;
    };
  };
  return {
    id: response.id || "",
    status: response.status || "pending",
    external_reference: response.external_reference || null,
    payer_email: response.payer_email || null,
    init_point: response.init_point || null,
    sandbox_init_point: extended.sandbox_init_point || null,
    next_payment_date: response.next_payment_date || null,
    auto_recurring: extended.auto_recurring
      ? {
          frequency: extended.auto_recurring.frequency,
          frequency_type: extended.auto_recurring.frequency_type,
          transaction_amount: extended.auto_recurring.transaction_amount,
          currency_id: extended.auto_recurring.currency_id,
          start_date: extended.auto_recurring.start_date,
          end_date: extended.auto_recurring.end_date,
        }
      : undefined,
    summarized: response.summarized
      ? {
          last_charged_date: response.summarized.last_charged_date,
          last_charged_amount: response.summarized.last_charged_amount,
          semaphore: response.summarized.semaphore,
        }
      : undefined,
    date_created: response.date_created,
    last_modified: response.last_modified,
  };
}

export function preapprovalCheckoutUrl(preapproval: MPPreapproval): string | null {
  const isTest = (process.env.MERCADOPAGO_ACCESS_TOKEN || "").startsWith("TEST-");
  if (isTest && preapproval.sandbox_init_point) return preapproval.sandbox_init_point;
  return preapproval.init_point || preapproval.sandbox_init_point || null;
}

export function mapPreapprovalStatus(status: string | undefined | null): AccountStatus {
  switch ((status || "").toLowerCase()) {
    case "authorized":
      return "active";
    case "paused":
      return "paused";
    case "cancelled":
    case "canceled":
      return "canceled";
    case "pending":
    default:
      return "pending";
  }
}

export function preapprovalPeriodEnd(preapproval: MPPreapproval): string | null {
  if (preapproval.next_payment_date) return preapproval.next_payment_date;
  if (preapproval.auto_recurring?.end_date) return preapproval.auto_recurring.end_date;
  return null;
}

export type PaymentOutcome = "approved" | "rejected" | "pending";

export function authorizedPaymentOutcome(payment: MPAuthorizedPayment): {
  outcome: PaymentOutcome;
  statusDetail: string;
} {
  const nested = (payment.payment?.status || "").toLowerCase();
  const top = (payment.status || "").toLowerCase();
  const status = nested || top;
  const detail = payment.payment?.status_detail || payment.status_detail || "";

  if (["approved", "processed", "authorized", "accredited"].includes(status)) {
    return { outcome: "approved", statusDetail: detail || status };
  }
  if (
    ["rejected", "failed", "cancelled", "canceled", "refunded", "charged_back"].includes(status)
  ) {
    return { outcome: "rejected", statusDetail: detail || status };
  }
  return { outcome: "pending", statusDetail: detail || status };
}

export function verifyWebhookSignature(input: {
  signature: string | undefined;
  requestId: string | undefined;
  dataId: string | undefined;
  secret: string | undefined;
}): boolean {
  if (!input.signature || !input.dataId || !input.secret || !input.requestId) return false;

  try {
    WebhookSignatureValidator.validate({
      xSignature: input.signature,
      xRequestId: input.requestId,
      dataId: input.dataId,
      secret: input.secret,
    });
    return true;
  } catch {
    return false;
  }
}
