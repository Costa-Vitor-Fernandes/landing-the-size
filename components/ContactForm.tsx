import { useState } from "react";
import Link from "next/link";
import { Icon } from "./Icons";

const INITIAL = { name: "", email: "", phone: "", message: "", consent: false };

export default function ContactForm() {
  const [formData, setFormData] = useState(INITIAL);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [error, setError] = useState("");

  function handleChange(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const { name, value, type } = event.target;
    const checked = type === "checkbox" ? (event.target as HTMLInputElement).checked : undefined;
    setFormData((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!formData.consent) return;

    setStatus("loading");
    setError("");
    try {
      const response = await fetch("/api/sendEmail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        setError(data.error || "Não foi possível enviar sua mensagem.");
        setStatus("error");
        return;
      }
      setStatus("success");
      setFormData(INITIAL);
    } catch {
      setError("Falha de conexão. Tente novamente.");
      setStatus("error");
    }
  }

  return (
    <div id="contato" className="grid overflow-hidden rounded-[24px] border border-ink/10 bg-white shadow-card lg:grid-cols-[0.85fr_1.15fr]">
      <div className="flex flex-col justify-between gap-6 bg-ink p-6 text-cream sm:p-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-cream/40">Fale com a gente</p>
          <h2 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-[-0.03em]">
            Quer ver o provador na sua loja antes de assinar?
          </h2>
          <p className="mt-3 text-sm leading-6 text-cream/55">
            Conte como a sua loja vende hoje. A gente mostra o provador funcionando
            com as suas tabelas de medidas e ajuda na integração.
          </p>
        </div>

        <div className="space-y-3 text-sm text-cream/70">
          <p className="flex items-center gap-2">
            <Icon name="mail" className="h-4 w-4 text-lime" />
            <a href="mailto:contato@usize.app" className="underline">
              contato@usize.app
            </a>
          </p>
          <p className="flex items-center gap-2">
            <Icon name="chart" className="h-4 w-4 text-lime" />
            Resposta em até 1 dia útil
          </p>
          <p className="flex items-center gap-2">
            <Icon name="shield" className="h-4 w-4 text-lime" />
            7 dias de garantia para assinar
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-6 sm:p-8">
        {status === "success" ? (
          <div className="flex h-full flex-col items-center justify-center py-10 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-lime">
              <Icon name="check" className="h-6 w-6" strokeWidth={2.5} />
            </span>
            <h3 className="mt-4 font-display text-xl font-extrabold">Mensagem enviada!</h3>
            <p className="mt-2 max-w-xs text-sm leading-6 text-ink/50">
              Obrigado pelo contato. Vamos responder no e-mail informado em até 1 dia útil.
            </p>
            <button
              type="button"
              onClick={() => setStatus("idle")}
              className="mt-5 text-sm font-semibold text-ink underline"
            >
              Enviar outra mensagem
            </button>
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="contact-name" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-ink/45">
                  Nome
                </label>
                <input
                  id="contact-name"
                  type="text"
                  name="name"
                  required
                  autoComplete="name"
                  value={formData.name}
                  onChange={handleChange}
                  className="min-h-[46px] w-full rounded-xl border border-ink/15 bg-cream/30 px-3.5 text-sm outline-none transition focus:border-ink focus:bg-white"
                />
              </div>
              <div>
                <label htmlFor="contact-email" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-ink/45">
                  E-mail
                </label>
                <input
                  id="contact-email"
                  type="email"
                  name="email"
                  required
                  autoComplete="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="min-h-[46px] w-full rounded-xl border border-ink/15 bg-cream/30 px-3.5 text-sm outline-none transition focus:border-ink focus:bg-white"
                />
              </div>
            </div>

            <div className="mt-4">
              <label htmlFor="contact-phone" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-ink/45">
                WhatsApp / telefone
              </label>
              <input
                id="contact-phone"
                type="tel"
                name="phone"
                required
                autoComplete="tel"
                value={formData.phone}
                onChange={handleChange}
                placeholder="(11) 99999-0000"
                className="min-h-[46px] w-full rounded-xl border border-ink/15 bg-cream/30 px-3.5 text-sm outline-none transition focus:border-ink focus:bg-white"
              />
            </div>

            <div className="mt-4">
              <label htmlFor="contact-message" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-ink/45">
                Conte sobre sua loja
              </label>
              <textarea
                id="contact-message"
                name="message"
                required
                rows={4}
                value={formData.message}
                onChange={handleChange}
                placeholder="Plataforma, volume de pedidos, maior dificuldade com trocas…"
                className="w-full rounded-xl border border-ink/15 bg-cream/30 px-3.5 py-3 text-sm outline-none transition focus:border-ink focus:bg-white"
              />
            </div>

            <label htmlFor="contact-consent" className="mt-4 flex cursor-pointer items-start gap-2.5">
              <input
                id="contact-consent"
                type="checkbox"
                name="consent"
                checked={formData.consent}
                onChange={handleChange}
                required
                className="mt-1 h-4 w-4 shrink-0 accent-ink"
              />
              <span className="text-xs leading-5 text-ink/50">
                Autorizo o tratamento dos meus dados conforme a{" "}
                <Link href="/politica-de-privacidade" target="_blank" className="font-semibold underline">
                  Política de Privacidade
                </Link>
                , para resposta a este contato.
              </span>
            </label>

            {status === "error" ? (
              <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-coral/10 p-3 text-sm text-[#8f2f19]">
                <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={!formData.consent || status === "loading"}
              className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-bold text-cream transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {status === "loading" ? (
                <>
                  <Icon name="loader" className="h-4 w-4 animate-spin" />
                  Enviando…
                </>
              ) : (
                <>
                  Falar com a equipe
                  <Icon name="arrow-right" className="h-4 w-4" />
                </>
              )}
            </button>
          </>
        )}
      </form>
    </div>
  );
}
