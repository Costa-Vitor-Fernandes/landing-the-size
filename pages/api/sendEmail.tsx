import type { NextApiRequest, NextApiResponse } from "next";
import { Resend } from "resend";
import { getRequestIp } from "@/lib/auth";
import { noStore, rateLimit, requireSameOrigin } from "@/lib/http";
import { escapeHtml, isValidEmail } from "@/lib/validation";

function text(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore(res);

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método não permitido." });
  }
  if (!requireSameOrigin(req, res)) return;

  const limit = rateLimit(`contact:${getRequestIp(req)}`, 5, 10 * 60 * 1000);
  if (!limit.ok) {
    res.setHeader("Retry-After", String(limit.retryAfter));
    return res.status(429).json({ error: "Muitas mensagens em pouco tempo. Aguarde alguns minutos." });
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const name = text(body.name, 80);
  const email = text(body.email, 254);
  const phone = text(body.phone, 40);
  const message = text(body.message, 2000);

  if (!isValidEmail(email)) return res.status(400).json({ error: "Informe um e-mail válido." });
  if (name.length < 2) return res.status(400).json({ error: "Informe seu nome." });
  if (message.length < 5) return res.status(400).json({ error: "Escreva uma mensagem." });
  if (body.consent !== true) {
    return res.status(400).json({ error: "É necessário aceitar a Política de Privacidade." });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") {
      console.info("[contato:dev] Mensagem recebida:", { name, email, phone, message });
      return res.status(200).json({ message: "Mensagem registrada em modo de desenvolvimento." });
    }
    return res.status(503).json({
      error: "Canal de contato indisponível no momento. Escreva para contato@usize.app.",
    });
  }

  try {
    const resend = new Resend(apiKey);
    const result = await resend.emails.send({
      from: process.env.EMAIL_FROM || "uSize <contato@usize.app>",
      to: process.env.CONTACT_EMAIL || "usize.web@gmail.com",
      replyTo: email,
      subject: `Contato uSize — ${name}`,
      html: `
        <h2>Novo contato — uSize</h2>
        <p><strong>Nome:</strong> ${escapeHtml(name)}</p>
        <p><strong>E-mail:</strong> ${escapeHtml(email)}</p>
        <p><strong>Telefone:</strong> ${escapeHtml(phone || "—")}</p>
        <p><strong>Mensagem:</strong></p>
        <p>${escapeHtml(message).replace(/\n/g, "<br/>")}</p>
        <p style="color:#777;font-size:12px">Consentimento LGPD registrado em ${new Date().toISOString()}.</p>
      `,
      text: `Novo contato — uSize\nNome: ${name}\nE-mail: ${email}\nTelefone: ${phone || "—"}\n\n${message}`,
    });

    if (result.error) {
      console.error("[contato] Resend retornou erro:", result.error);
      return res.status(502).json({ error: "Não foi possível enviar agora. Tente novamente." });
    }

    return res.status(200).json({ message: "Mensagem enviada com sucesso." });
  } catch (error) {
    console.error("[contato] Falha ao enviar:", error);
    return res.status(500).json({ error: "Erro ao enviar. Tente novamente ou escreva para contato@usize.app." });
  }
}
