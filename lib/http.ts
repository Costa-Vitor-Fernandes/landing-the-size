import type { NextApiRequest, NextApiResponse } from "next";
import { getSessionAccountId, isSameOrigin } from "./auth";
import { findAccountById, type Account } from "./repo";

export function noStore(res: NextApiResponse): void {
  res.setHeader("Cache-Control", "no-store, max-age=0");
}

export function methodNotAllowed(
  req: NextApiRequest,
  res: NextApiResponse,
  allowed: string[]
): boolean {
  if (allowed.includes(req.method || "")) return false;
  res.setHeader("Allow", allowed.join(", "));
  res.status(405).json({ error: "Método não permitido." });
  return true;
}

export function badRequest(res: NextApiResponse, error: string): void {
  res.status(400).json({ error });
}

export function unauthorized(res: NextApiResponse): void {
  res.status(401).json({ error: "Faça login para continuar." });
}

export function forbidden(res: NextApiResponse, error = "Acesso negado."): void {
  res.status(403).json({ error });
}

export function serverError(res: NextApiResponse, error = "Erro interno. Tente novamente."): void {
  res.status(500).json({ error });
}

export async function requireSessionAccount(
  req: NextApiRequest,
  res: NextApiResponse
): Promise<Account | null> {
  const accountId = await getSessionAccountId(req);
  if (!accountId) {
    unauthorized(res);
    return null;
  }
  const account = await findAccountById(accountId);
  if (!account) {
    unauthorized(res);
    return null;
  }
  return account;
}

export function requireSameOrigin(req: NextApiRequest, res: NextApiResponse): boolean {
  if (isSameOrigin(req)) return true;
  forbidden(res, "Origem da requisição inválida.");
  return false;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();

export function rateLimit(
  key: string,
  max: number,
  windowMs: number
): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfter: 0 };
  }

  if (bucket.count >= max) {
    return { ok: false, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
  }

  bucket.count += 1;
  return { ok: true, retryAfter: 0 };
}

// Limpa entradas velhas de tempos em tempos para não crescer sem limite.
if (typeof setInterval === "function") {
  const timer = setInterval(() => {
    const now = Date.now();
    buckets.forEach((bucket, key) => {
      if (bucket.resetAt <= now) buckets.delete(key);
    });
  }, 60_000);
  if (typeof timer.unref === "function") timer.unref();
}

export function splitName(full: string): string {
  return full.trim().split(/\s+/)[0] || full;
}
