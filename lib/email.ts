import { Resend } from "resend";
import type { Account } from "./repo";
import { escapeHtml } from "./validation";
import { getBaseUrl } from "./auth";
import { getPlan } from "./plans";

const FROM = process.env.EMAIL_FROM || "uSize <contato@usize.app>";

function resendClient(): Resend | null {
  if (!process.env.RESEND_API_KEY) return null;
  return new Resend(process.env.RESEND_API_KEY);
}

async function send(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ sent: boolean; error?: string }> {
  const client = resendClient();
  if (!client) {
    console.info(`[email:dev] Para: ${input.to} | Assunto: ${input.subject}`);
    console.info(input.text);
    return { sent: false, error: "RESEND_API_KEY não configurada" };
  }

  try {
    const result = await client.emails.send({
      from: FROM,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });
    if (result.error) {
      console.error("[email] Resend retornou erro:", result.error);
      return { sent: false, error: result.error.message };
    }
    return { sent: true };
  } catch (error) {
    console.error("[email] Falha ao enviar:", error);
    return { sent: false, error: error instanceof Error ? error.message : "erro desconhecido" };
  }
}

function layout(title: string, body: string, cta?: { label: string; url: string }): string {
  return `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:0;background:#f4f4f0;font-family:Arial,Helvetica,sans-serif;color:#171717">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f4f0;padding:32px 16px">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:16px;padding:32px">
            <tr><td style="font-size:22px;font-weight:700;letter-spacing:-0.5px;padding-bottom:20px">uSize</td></tr>
            <tr><td style="font-size:24px;font-weight:700;line-height:1.25;padding-bottom:16px">${title}</td></tr>
            <tr><td style="font-size:15px;line-height:1.7;color:#444">${body}</td></tr>
            ${
              cta
                ? `<tr><td style="padding-top:24px"><a href="${cta.url}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:10px">${cta.label}</a></td></tr>
                   <tr><td style="padding-top:14px;font-size:12px;color:#888;word-break:break-all">Se o botão não funcionar, copie este link: ${cta.url}</td></tr>`
                : ""
            }
            <tr><td style="padding-top:28px;font-size:12px;color:#999;border-top:1px solid #eee;margin-top:24px">uSize · provador virtual para e-commerce de moda<br/>Se você não solicitou este e-mail, pode ignorá-lo.</td></tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendLoginEmail(
  account: Account,
  rawToken: string,
  next = "/painel",
  welcome = false
): Promise<{ sent: boolean; link: string; error?: string }> {
  const base = getBaseUrl();
  const link = `${base}/api/auth/verify?token=${encodeURIComponent(rawToken)}&next=${encodeURIComponent(next)}`;
  const firstName = account.storeName.split(" ")[0] || account.storeName;
  const planName = getPlan(account.planId)?.name || account.planId;

  const title = welcome ? `Bem-vindo, ${escapeHtml(firstName)}!` : "Seu link de acesso";
  const body = welcome
    ? `Sua assinatura do plano <strong>${escapeHtml(planName)}</strong> está ativa. Agora é só cadastrar as tabelas de medidas da sua loja e copiar o código de integração.`
    : `Clique no botão abaixo para entrar no painel da <strong>${escapeHtml(account.storeName)}</strong>. O link vale por 20 minutos e só pode ser usado uma vez.`;

  const html = layout(title, body, {
    label: welcome ? "Configurar minhas tabelas" : "Entrar no painel",
    url: link,
  });
  const text = `${title}\n\n${body.replace(/<[^>]+>/g, "")}\n\n${link}\n\nO link vale por 20 minutos.`;

  const result = await send({
    to: account.email,
    subject: welcome ? "Sua conta uSize está pronta" : "Seu link de acesso ao uSize",
    html,
    text,
  });

  return { ...result, link };
}

export async function sendSubscriptionNotification(account: Account): Promise<void> {
  const owner = process.env.CONTACT_EMAIL;
  if (!owner) return;
  const html = layout(
    "Nova assinatura no uSize",
    `<p><strong>Loja:</strong> ${escapeHtml(account.storeName)}</p>
     <p><strong>E-mail:</strong> ${escapeHtml(account.email)}</p>
     <p><strong>Plano:</strong> ${escapeHtml(account.planId)}</p>
     <p><strong>ID da conta:</strong> ${escapeHtml(account.id)}</p>`
  );
  await send({
    to: owner,
    subject: `Nova assinatura: ${account.storeName}`,
    html,
    text: `Nova assinatura\nLoja: ${account.storeName}\nE-mail: ${account.email}\nPlano: ${getPlan(account.planId)?.name || account.planId}\nID: ${account.id}`,
  });
}

export async function sendCancellationNotification(account: Account): Promise<void> {
  const until = account.currentPeriodEnd
    ? new Date(account.currentPeriodEnd).toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    : "o fim do período já pago";
  const text = `Sua assinatura uSize foi cancelada. Você mantém o acesso até ${until}.`;
  await send({
    to: account.email,
    subject: "Assinatura uSize cancelada",
    html: layout("Assinatura cancelada", `<p>${escapeHtml(text)}</p><p>Se mudar de ideia, é só assinar novamente pelo site.</p>`),
    text,
  });
}
