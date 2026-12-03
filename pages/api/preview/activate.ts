import type { NextApiRequest, NextApiResponse } from "next";
import {
  SESSION_COOKIE,
  cookieHeader,
  createSessionToken,
  getRequestIp,
} from "@/lib/auth";
import { noStore, rateLimit, requireSameOrigin } from "@/lib/http";
import { createAccount, findAccountByEmail } from "@/lib/repo";
import { activateMockSubscription, isMockPaymentsEnabled } from "@/lib/subscription";

/**
 * Atalho de preview: cria/ativa uma loja de teste sem passar pelo checkout.
 * Só existe quando PAYMENTS_MOCK=1 em desenvolvimento/preview.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore(res);

  if (!isMockPaymentsEnabled()) {
    return res.status(404).json({ error: "Modo de teste indisponível." });
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método não permitido." });
  }
  if (!requireSameOrigin(req, res)) return;

  const limit = rateLimit(`preview-activate:${getRequestIp(req)}`, 10, 10 * 60 * 1000);
  if (!limit.ok) {
    return res.status(429).json({ error: "Muitas ativações. Aguarde alguns minutos." });
  }

  const email = "preview@usize.test";
  let account = await findAccountByEmail(email);
  if (!account) {
    account = await createAccount({
      email,
      storeName: "Loja de Teste",
      storeUrl: "https://example.com",
      planId: "pro",
    });
  }

  account = await activateMockSubscription(account);
  const session = await createSessionToken(account.id);
  res.setHeader("Set-Cookie", cookieHeader(SESSION_COOKIE, session, 60 * 60 * 24 * 30));

  return res.status(200).json({
    ok: true,
    mock: true,
    email,
    redirectUrl: "/painel?bemvindo=1",
  });
}
