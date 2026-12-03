import { SignJWT, jwtVerify } from "jose";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { NextApiRequest } from "next";

export const SESSION_COOKIE = "usize_session";
export const CHECKOUT_COOKIE = "usize_checkout";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30;
const CHECKOUT_MAX_AGE = 60 * 60 * 2;
const DEV_SECRET = "usize-development-secret-change-me-0123456789abcdef";

function secretKey(): Uint8Array {
  const configured = process.env.AUTH_SECRET;
  if (configured && configured.length >= 32) {
    return new TextEncoder().encode(configured);
  }
  if (process.env.NODE_ENV !== "production") {
    return new TextEncoder().encode(DEV_SECRET);
  }
  throw new Error(
    "AUTH_SECRET não configurada. Gere uma chave com `openssl rand -base64 32`."
  );
}

async function sign(accountId: string, purpose: "session" | "checkout", seconds: number) {
  return new SignJWT({ purpose })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(accountId)
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime(`${seconds}s`)
    .sign(secretKey());
}

async function verify(token: string, purpose: "session" | "checkout"): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    if (payload.purpose !== purpose || typeof payload.sub !== "string") return null;
    return payload.sub;
  } catch {
    return null;
  }
}

export function createSessionToken(accountId: string): Promise<string> {
  return sign(accountId, "session", SESSION_MAX_AGE);
}

export function createCheckoutToken(accountId: string): Promise<string> {
  return sign(accountId, "checkout", CHECKOUT_MAX_AGE);
}

export function verifySessionToken(token: string): Promise<string | null> {
  return verify(token, "session");
}

export function verifyCheckoutToken(token: string): Promise<string | null> {
  return verify(token, "checkout");
}

export function newLoginToken(): { raw: string; hash: string } {
  const raw = randomBytes(32).toString("base64url");
  return { raw, hash: hashToken(raw) };
}

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export function cookieHeader(name: string, value: string, maxAgeSeconds: number): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (process.env.NODE_ENV === "production") parts.push("Secure");
  return parts.join("; ");
}

export function clearCookieHeader(name: string): string {
  const parts = [`${name}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (process.env.NODE_ENV === "production") parts.push("Secure");
  return parts.join("; ");
}

export function parseCookies(header: string | undefined): Record<string, string> {
  if (!header) return {};
  return header.split(";").reduce<Record<string, string>>((acc, part) => {
    const index = part.indexOf("=");
    if (index === -1) return acc;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (name) {
      try {
        acc[name] = decodeURIComponent(value);
      } catch {
        acc[name] = value;
      }
    }
    return acc;
  }, {});
}

export function readCookie(req: NextApiRequest, name: string): string | undefined {
  return parseCookies(req.headers.cookie)[name];
}

export async function getSessionAccountId(req: NextApiRequest): Promise<string | null> {
  const token = readCookie(req, SESSION_COOKIE);
  return token ? verifySessionToken(token) : null;
}

export async function getCheckoutAccountId(req: NextApiRequest): Promise<string | null> {
  const token = readCookie(req, CHECKOUT_COOKIE);
  return token ? verifyCheckoutToken(token) : null;
}

export function getBaseUrl(): string {
  const configured = process.env.PUBLIC_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL;
  if (configured && !(process.env.NODE_ENV === "production" && /localhost|127\.0\.0\.1/.test(configured))) {
    return configured.replace(/\/+$/, "");
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  if (process.env.NODE_ENV === "production") return "https://usize.vercel.app";
  return "http://localhost:3000";
}

/** URL do deployment atual, útil para embeds e links de preview. */
export function getRequestBaseUrl(req: {
  headers: Record<string, string | string[] | undefined>;
}): string {
  const rawHost = req.headers["x-forwarded-host"] || req.headers.host;
  const host = Array.isArray(rawHost) ? rawHost[0] : rawHost;
  if (!host) return getBaseUrl();
  const forwarded = req.headers["x-forwarded-proto"];
  const proto =
    (Array.isArray(forwarded) ? forwarded[0] : forwarded) ||
    (host.includes("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`.replace(/\/+$/, "");
}

export function getRequestIp(req: NextApiRequest): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket.remoteAddress || "unknown";
}

export function isSameOrigin(req: NextApiRequest): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const expected = new URL(getBaseUrl()).host;
    return originHost === expected || originHost === req.headers.host;
  } catch {
    return false;
  }
}

export function safeNextPath(value: unknown, fallback = "/painel"): string {
  if (typeof value !== "string") return fallback;
  if (value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value)) return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  return value;
}
