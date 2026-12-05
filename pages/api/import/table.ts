import type { NextApiRequest, NextApiResponse } from "next";
import {
  methodNotAllowed,
  noStore,
  rateLimit,
  requireSameOrigin,
  requireSessionAccount,
} from "@/lib/http";
import { extractTextFromPdf } from "@/lib/pdfText";
import { parseMeasurementText } from "@/lib/tableImport";
import { hasAccess } from "@/lib/subscription";
import { cleanText } from "@/lib/validation";

export const config = {
  api: { bodyParser: { sizeLimit: "10mb" } },
};

function decodeBase64(value: string): Uint8Array {
  return new Uint8Array(Buffer.from(value, "base64"));
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore(res);
  if (methodNotAllowed(req, res, ["POST"])) return;

  const account = await requireSessionAccount(req, res);
  if (!account) return;
  if (!requireSameOrigin(req, res)) return;
  if (!hasAccess(account)) {
    return res.status(402).json({ error: "Sua assinatura precisa estar ativa para importar." });
  }

  const limit = rateLimit(`import:${account.id}`, 20, 10 * 60 * 1000);
  if (!limit.ok) {
    res.setHeader("Retry-After", String(limit.retryAfter));
    return res.status(429).json({ error: "Muitas importações. Aguarde alguns minutos." });
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const kind = body.kind === "pdf" ? "pdf" : body.kind === "text" ? "text" : "csv";
  const category = cleanText(body.category, 40) || "Tabela importada";
  const rawText = typeof body.text === "string" ? body.text : "";
  const base64 = typeof body.dataBase64 === "string" ? body.dataBase64 : "";

  try {
    let text = rawText;

    if (!text && base64) {
      const data = decodeBase64(base64);
      if (data.byteLength > 8 * 1024 * 1024) {
        return res.status(413).json({ error: "Arquivo muito grande. Use até 8 MB." });
      }
      if (kind === "pdf") {
        text = await extractTextFromPdf(data);
      } else {
        text = new TextDecoder("utf-8").decode(data);
      }
    }

    if (!text.trim()) {
      return res.status(400).json({ error: "Envie um arquivo ou texto para importar." });
    }

    const parsed = parseMeasurementText(text, category);
    if (!parsed.ok) return res.status(422).json({ error: parsed.error });

    return res.status(200).json({
      body: parsed.value.body,
      source: kind,
    });
  } catch (error) {
    console.error("[import/table] Falha:", error);
    return res.status(422).json({
      error:
        error instanceof Error
          ? error.message
          : "Não foi possível ler o arquivo. Tente CSV ou revise o PDF.",
    });
  }
}
