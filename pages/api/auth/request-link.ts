import type { NextApiRequest, NextApiResponse } from "next";
import { getRequestIp, safeNextPath } from "@/lib/auth";
import { noStore, rateLimit, requireSameOrigin } from "@/lib/http";
import { findAccountByEmail } from "@/lib/repo";
import { issueLoginLink } from "@/lib/subscription";
import { isValidEmail } from "@/lib/validation";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore(res);

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método não permitido." });
  }
  if (!requireSameOrigin(req, res)) return;

  const body = (req.body || {}) as Record<string, unknown>;
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const next = safeNextPath(body.next, "/painel");

  const ip = getRequestIp(req);
  const limit = rateLimit(`login:${ip}`, 6, 10 * 60 * 1000);
  if (!limit.ok) {
    res.setHeader("Retry-After", String(limit.retryAfter));
    return res.status(429).json({ error: "Muitas tentativas. Aguarde alguns minutos." });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({ error: "Informe um e-mail válido." });
  }

  let devLink: string | undefined;
  const account = await findAccountByEmail(email);
  if (account) {
    const login = await issueLoginLink(account, next);
    if (process.env.NODE_ENV !== "production" && !process.env.RESEND_API_KEY) {
      devLink = login.link;
    }
  }

  return res.status(200).json({
    ok: true,
    message: "Se este e-mail estiver cadastrado, enviamos um link de acesso. Ele vale por 20 minutos.",
    devLink,
  });
}
