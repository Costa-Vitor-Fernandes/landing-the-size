import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "./Icons";
import type { MPPixPayment } from "@/lib/mercadopago";

type PixStatus = "pending" | "approved" | "rejected" | "expired" | "error";

const STATUS_TEXT: Record<PixStatus, string> = {
  pending: "Aguardando o pagamento",
  approved: "Pagamento confirmado",
  rejected: "Pagamento não aprovado",
  expired: "Pix expirado",
  error: "Não conseguimos consultar o pagamento",
};

export function PixModal({
  pix,
  email,
  planName,
  amount,
  onClose,
}: {
  pix: MPPixPayment;
  email: string;
  planName: string;
  amount: string;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<PixStatus>("pending");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);
  const redirected = useRef(false);

  const check = useCallback(async () => {
    if (redirected.current) return;
    setChecking(true);
    try {
      const response = await fetch(
        `/api/checkout/pix/status?paymentId=${encodeURIComponent(pix.id)}`,
        { cache: "no-store" }
      );
      const data = (await response.json().catch(() => ({}))) as {
        status?: string;
        hasAccess?: boolean;
        error?: string;
      };

      if (response.status === 401) {
        setStatus("error");
        setMessage("Sua sessão de checkout expirou. Entre com o e-mail usado na compra.");
        return;
      }
      if (!response.ok) {
        setStatus("error");
        setMessage(data.error || "Não foi possível consultar o pagamento.");
        return;
      }

      if (data.status === "approved" && data.hasAccess) {
        setStatus("approved");
        redirected.current = true;
        window.setTimeout(() => window.location.assign("/painel?bemvindo=1"), 900);
        return;
      }
      if (data.status === "rejected" || data.status === "cancelled" || data.status === "canceled") {
        setStatus("rejected");
        setMessage("O pagamento não foi aprovado. Gere um novo Pix para tentar de novo.");
        return;
      }
      if (data.status === "expired") {
        setStatus("expired");
        setMessage("Este Pix expirou. Feche esta janela e gere outro.");
        return;
      }
      setStatus("pending");
    } catch {
      setStatus("error");
      setMessage("Falha de conexão ao consultar o pagamento.");
    } finally {
      setChecking(false);
    }
  }, [pix.id]);

  useEffect(() => {
    void check();
    const timer = window.setInterval(() => {
      if (!redirected.current) void check();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [check]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && status !== "approved") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, status]);

  async function copyCode() {
    if (!pix.qrCode) return;
    try {
      await navigator.clipboard.writeText(pix.qrCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // O código continua visível para copiar manualmente.
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/70 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Pagamento via Pix"
      onClick={() => {
        if (status !== "approved") onClose();
      }}
    >
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-[24px] bg-cream p-5 shadow-2xl sm:p-7"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink/40">Pagamento via Pix</p>
            <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight">
              {planName} · {amount}
            </h2>
            <p className="mt-1 text-sm text-ink/50">Acesso por 30 dias · sem renovação automática</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={status === "approved"}
            className="grid h-9 w-9 place-items-center rounded-full bg-ink text-cream disabled:opacity-40"
            aria-label="Fechar pagamento Pix"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>

        {status === "approved" ? (
          <div className="mt-8 flex flex-col items-center py-8 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-lime">
              <Icon name="check" className="h-8 w-8" strokeWidth={2.6} />
            </span>
            <p className="mt-4 font-display text-xl font-extrabold">Pagamento confirmado!</p>
            <p className="mt-2 text-sm text-ink/55">Liberando seu acesso e abrindo o painel…</p>
          </div>
        ) : (
          <>
            <div className="mt-5 grid gap-5 sm:grid-cols-[180px_1fr] sm:items-start">
              <div className="mx-auto w-full max-w-[200px] rounded-2xl border border-ink/10 bg-white p-3">
                {pix.qrCodeBase64 ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`data:image/png;base64,${pix.qrCodeBase64}`}
                    alt="QR Code para pagamento via Pix"
                    className="h-auto w-full"
                  />
                ) : (
                  <div className="flex h-40 items-center justify-center rounded-xl bg-cream text-center text-xs text-ink/45">
                    Use o código Pix abaixo no app do seu banco.
                  </div>
                )}
              </div>

              <div className="min-w-0">
                <p className="text-sm leading-6 text-ink/60">
                  Abra o app do seu banco, escolha <strong>Pix</strong> e escaneie o QR Code ou
                  cole o código copia e cola.
                </p>

                {pix.qrCode ? (
                  <div className="mt-3 flex gap-2">
                    <input
                      readOnly
                      value={pix.qrCode}
                      className="min-w-0 flex-1 rounded-xl border border-ink/10 bg-white px-3 py-2 font-mono text-[10px] text-ink/60 outline-none"
                      onFocus={(event) => event.currentTarget.select()}
                      aria-label="Código Pix copia e cola"
                    />
                    <button
                      type="button"
                      onClick={() => void copyCode()}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-ink px-3 text-xs font-bold text-cream"
                    >
                      <Icon name={copied ? "check" : "copy"} className="h-3.5 w-3.5" />
                      {copied ? "Copiado" : "Copiar"}
                    </button>
                  </div>
                ) : null}

                {pix.ticketUrl ? (
                  <a
                    href={pix.ticketUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-ink underline"
                  >
                    Abrir no Mercado Pago
                    <Icon name="external" className="h-3.5 w-3.5" />
                  </a>
                ) : null}

                <p className="mt-4 text-xs leading-5 text-ink/45">
                  Enviamos o acesso para <strong className="text-ink/65">{email}</strong> após a
                  confirmação. Você também pode entrar com esse e-mail em{" "}
                  <Link href="/entrar" className="underline">
                    /entrar
                  </Link>
                  .
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-start gap-3 rounded-xl bg-white p-3.5">
              <span
                className={`mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                  status === "pending" ? "animate-pulse-soft bg-[#E8B64B]" : "bg-coral"
                }`}
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{STATUS_TEXT[status]}</p>
                <p className="mt-0.5 text-xs leading-5 text-ink/45">
                  {message || (status === "pending" ? "Assim que o banco confirmar, o painel abre sozinho." : "")}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => void check()}
                disabled={checking}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-cream disabled:opacity-50"
              >
                <Icon name="refresh" className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
                Já paguei, verificar
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/15 px-5 py-2.5 text-sm font-bold text-ink hover:bg-white"
              >
                Fechar
              </button>
            </div>

            <p className="mt-4 text-center text-[11px] text-ink/35">
              O QR Code expira em 30 minutos. O Pix é processado pelo Mercado Pago.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
