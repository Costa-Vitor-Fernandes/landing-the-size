import { useEffect, useMemo, useState } from "react";
import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { SiteHeader } from "@/components/SiteHeader";
import { Icon } from "@/components/Icons";
import { PixModal } from "@/components/PixModal";
import { formatBRL, getPlan, PLAN_LIST, type PlanId } from "@/lib/plans";
import type { MPPixPayment } from "@/lib/mercadopago";
import { isMockPaymentsEnabled } from "@/lib/subscription";

interface FormState {
  storeName: string;
  email: string;
  storeUrl: string;
  consent: boolean;
}

const INITIAL: FormState = { storeName: "", email: "", storeUrl: "", consent: false };

export default function AssinarPage({ mockMode = false }: { mockMode?: boolean }) {
  const router = useRouter();
  const queryPlan = typeof router.query.plano === "string" ? router.query.plano : "pro";
  const selectedFromQuery = getPlan(queryPlan)?.id ?? "pro";

  const [planId, setPlanId] = useState<PlanId>(selectedFromQuery);
  const [form, setForm] = useState<FormState>(INITIAL);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "pix">("card");
  const [pix, setPix] = useState<MPPixPayment | null>(null);
  const [activating, setActivating] = useState(false);

  useEffect(() => {
    const next = getPlan(router.query.plano);
    if (next) setPlanId(next.id);
  }, [router.query.plano]);

  const plan = useMemo(() => getPlan(planId), [planId]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function activatePreview() {
    setActivating(true);
    setError("");
    try {
      const response = await fetch("/api/preview/activate", { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        redirectUrl?: string;
      };
      if (!response.ok || !data.redirectUrl) {
        setError(data.error || "Não foi possível ativar a conta de teste.");
        return;
      }
      await router.push(data.redirectUrl);
    } catch {
      setError("Falha de conexão ao ativar a conta de teste.");
    } finally {
      setActivating(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!plan) return;
    setStatus("loading");
    setError("");
    setNotice("");

    try {
      const endpoint = paymentMethod === "pix" ? "/api/checkout/pix" : "/api/checkout";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: plan.id,
          email: form.email,
          storeName: form.storeName,
          storeUrl: form.storeUrl,
          consent: form.consent,
        }),
      });
      const text = await response.text();
      let data: {
        error?: string;
        message?: string;
        redirectUrl?: string;
        alreadySubscribed?: boolean;
        devLink?: string;
        pix?: MPPixPayment;
      } = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = {};
      }

      if (!response.ok) {
        setError(
          data.error ||
            (response.status >= 500
              ? "Serviço de assinatura indisponível no momento. Tente novamente em instantes."
              : "Não foi possível iniciar o pagamento. Tente novamente.")
        );
        setStatus("error");
        return;
      }

      if (data.alreadySubscribed) {
        setStatus("success");
        setNotice(data.message || "Sua assinatura já está ativa. Enviamos um link de acesso para o seu e-mail.");
        if (data.devLink) setNotice(`${data.message} Link de teste: ${data.devLink}`);
        return;
      }

      if (data.redirectUrl) {
        if (data.redirectUrl.startsWith("/")) {
          await router.push(data.redirectUrl);
        } else {
          window.location.assign(data.redirectUrl);
        }
        return;
      }

      if (data.pix) {
        setPix(data.pix);
        setStatus("idle");
        return;
      }

      setError("Pagamento indisponível no momento. Tente novamente.");
      setStatus("error");
    } catch {
      setError("Falha de conexão. Verifique sua internet e tente novamente.");
      setStatus("error");
    }
  }

  return (
    <div className="min-h-screen bg-cream">
      <Head>
        <title>Assinar o uSize — escolha seu plano</title>
        <meta name="robots" content="noindex" />
      </Head>
      <SiteHeader variant="minimal" />

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-ink/45">Assinatura uSize</p>
          <h1 className="mt-3 font-display text-4xl font-extrabold tracking-[-0.04em] text-ink sm:text-5xl">
            Em poucos minutos, sua loja com provador virtual.
          </h1>
          <p className="mt-4 text-base leading-7 text-ink/60">
            Escolha o plano, preencha os dados da loja e pague no cartão ou via Pix. Você
            recebe um link de acesso por e-mail para cadastrar suas tabelas de medidas.
          </p>

          {mockMode ? (
            <div className="mt-5 rounded-2xl border border-[#8B6B2E]/30 bg-[#FFF8E6] p-4 text-sm text-[#6b4c00]">
              <p className="font-bold">Modo de teste (preview)</p>
              <p className="mt-1 leading-6">
                Este ambiente não cobra nada. Use o atalho abaixo para simular um pagamento
                aprovado e abrir o painel imediatamente.
              </p>
              <button
                type="button"
                onClick={() => void activatePreview()}
                disabled={activating}
                className="mt-3 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-ink px-5 py-2 text-xs font-bold text-cream disabled:opacity-50"
              >
                {activating ? <Icon name="loader" className="h-4 w-4 animate-spin" /> : null}
                Ativar conta de teste agora
              </button>
            </div>
          ) : null}
        </div>

        <form onSubmit={handleSubmit} className="mt-10 grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
          <div className="space-y-6">
            <section className="rounded-[24px] border border-ink/10 bg-white p-5 shadow-card sm:p-7">
              <h2 className="font-display text-lg font-bold">1. Escolha seu plano</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {PLAN_LIST.map((option) => {
                  const active = option.id === planId;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setPlanId(option.id)}
                      aria-pressed={active}
                      className={`relative rounded-2xl border p-4 text-left transition-all ${
                        active
                          ? "border-ink bg-ink text-cream shadow-soft"
                          : "border-ink/12 bg-cream/40 text-ink hover:border-ink/30"
                      }`}
                    >
                      {option.highlighted ? (
                        <span className="absolute -top-2.5 right-3 rounded-full bg-lime px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink">
                          Popular
                        </span>
                      ) : null}
                      <p className="font-display text-base font-extrabold">{option.name}</p>
                      <p className={`mt-0.5 text-sm font-semibold ${active ? "text-lime" : "text-ink/70"}`}>
                        {formatBRL(option.priceCents)}
                        <span className="text-xs font-normal">/mês</span>
                      </p>
                      <p className={`mt-2 text-[11px] leading-4 ${active ? "text-cream/70" : "text-ink/45"}`}>
                        {option.maxTables === null ? "Modelagens ilimitadas" : `${option.maxTables} modelagens`}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 border-t border-ink/8 pt-5">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink/45">
                  Forma de pagamento
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2 rounded-2xl bg-cream/60 p-1.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("card")}
                    aria-pressed={paymentMethod === "card"}
                    className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                      paymentMethod === "card"
                        ? "bg-white text-ink shadow-card"
                        : "text-ink/50 hover:text-ink"
                    }`}
                  >
                    <Icon name="card" className="h-4 w-4" />
                    Cartão recorrente
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("pix")}
                    aria-pressed={paymentMethod === "pix"}
                    className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                      paymentMethod === "pix"
                        ? "bg-white text-ink shadow-card"
                        : "text-ink/50 hover:text-ink"
                    }`}
                  >
                    <Icon name="sparkles" className="h-4 w-4" />
                    Pix (30 dias)
                  </button>
                </div>
                <p className="mt-2 text-xs leading-5 text-ink/40">
                  {paymentMethod === "pix"
                    ? "Pix é pagamento avulso: libera 30 dias e não renova automaticamente."
                    : "Cobrança mensal automática no cartão, com cancelamento pelo painel."}
                </p>
              </div>
            </section>

            <section className="rounded-[24px] border border-ink/10 bg-white p-5 shadow-card sm:p-7">
              <h2 className="font-display text-lg font-bold">2. Dados da loja</h2>
              <div className="mt-5 grid gap-5">
                <div>
                  <label htmlFor="storeName" className="mb-1.5 block text-sm font-semibold text-ink/80">
                    Nome da loja
                  </label>
                  <input
                    id="storeName"
                    type="text"
                    autoComplete="organization"
                    required
                    maxLength={80}
                    value={form.storeName}
                    onChange={(event) => update("storeName", event.target.value)}
                    placeholder="Ex.: Ateliê Maré"
                    className="min-h-[48px] w-full rounded-xl border border-ink/15 bg-cream/30 px-4 text-sm outline-none transition focus:border-ink focus:bg-white"
                  />
                </div>

                <div>
                  <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-ink/80">
                    E-mail para acesso e cobrança
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={form.email}
                    onChange={(event) => update("email", event.target.value)}
                    placeholder="voce@sualoja.com.br"
                    className="min-h-[48px] w-full rounded-xl border border-ink/15 bg-cream/30 px-4 text-sm outline-none transition focus:border-ink focus:bg-white"
                  />
                  <p className="mt-1.5 text-xs text-ink/40">
                    É para este e-mail que enviamos o link de acesso ao painel.
                  </p>
                </div>

                <div>
                  <label htmlFor="storeUrl" className="mb-1.5 block text-sm font-semibold text-ink/80">
                    URL da loja <span className="font-normal text-ink/40">(opcional)</span>
                  </label>
                  <input
                    id="storeUrl"
                    type="text"
                    inputMode="url"
                    autoComplete="url"
                    value={form.storeUrl}
                    onChange={(event) => update("storeUrl", event.target.value)}
                    placeholder="https://sualoja.com.br"
                    className="min-h-[48px] w-full rounded-xl border border-ink/15 bg-cream/30 px-4 text-sm outline-none transition focus:border-ink focus:bg-white"
                  />
                </div>
              </div>
            </section>

            <section className="rounded-[24px] border border-ink/10 bg-white p-5 shadow-card sm:p-7">
              <h2 className="font-display text-lg font-bold">3. Confirmação</h2>
              <label htmlFor="consent" className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl bg-cream/50 p-4">
                <input
                  id="consent"
                  type="checkbox"
                  checked={form.consent}
                  onChange={(event) => update("consent", event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-ink"
                  required
                />
                <span className="text-sm leading-6 text-ink/65">
                  Li e aceito os{" "}
                  <Link href="/termos" target="_blank" className="font-semibold underline">
                    Termos de Uso
                  </Link>{" "}
                  e a{" "}
                  <Link href="/politica-de-privacidade" target="_blank" className="font-semibold underline">
                    Política de Privacidade
                  </Link>
                  . Autorizo a cobrança do plano escolhido (mensal no cartão ou
                  avulsa via Pix por 30 dias) e o tratamento dos meus dados para a
                  prestação do serviço.
                </span>
              </label>

              {error ? (
                <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-coral/10 p-3 text-sm text-[#8f2f19]">
                  <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
                  {error}
                </p>
              ) : null}
              {notice ? (
                <p className="mt-4 rounded-xl bg-moss/10 p-3 text-sm text-moss">{notice}</p>
              ) : null}

              <button
                type="submit"
                disabled={status === "loading" || !form.consent}
                className="mt-5 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-bold text-cream transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {status === "loading" ? (
                  <>
                    <Icon name="loader" className="h-4 w-4 animate-spin" />
                    {paymentMethod === "pix" ? "Gerando Pix…" : "Abrindo o pagamento…"}
                  </>
                ) : (
                  <>
                    {paymentMethod === "pix"
                      ? `Gerar Pix de ${plan ? formatBRL(plan.priceCents) : ""}`
                      : "Ir para o pagamento seguro"}
                    <Icon name="arrow-right" className="h-4 w-4" />
                  </>
                )}
              </button>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] text-ink/40">
                <Icon name="lock" className="h-3.5 w-3.5" />
                {paymentMethod === "pix"
                  ? "Pix processado pelo Mercado Pago. O QR Code vale por 30 minutos."
                  : "Pagamento processado pelo Mercado Pago. Não armazenamos dados do cartão."}
              </p>
            </section>
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-[24px] border border-ink/10 bg-ink p-6 text-cream shadow-soft sm:p-7">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-cream/40">Resumo</p>
              <div className="mt-4 flex items-baseline justify-between gap-3">
                <h2 className="font-display text-2xl font-extrabold">{plan?.name}</h2>
                <p className="text-right">
                  <span className="font-display text-3xl font-extrabold tracking-tight">
                    {plan ? formatBRL(plan.priceCents) : "—"}
                  </span>
                  <span className="text-sm text-cream/50">
                    {paymentMethod === "pix" ? "/30 dias" : "/mês"}
                  </span>
                </p>
              </div>
              <p className="mt-1 text-sm text-cream/65">{plan?.tagline}</p>

              <div className="my-6 h-px bg-cream/12" />

              <ul className="space-y-3 text-sm text-cream/80">
                {(plan?.features || []).map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-lime text-ink">
                      <Icon name="check" className="h-3 w-3" strokeWidth={2.5} />
                    </span>
                    {feature}
                  </li>
                ))}
              </ul>

              <div className="my-6 h-px bg-cream/12" />

              <ul className="space-y-3 text-xs text-cream/65">
                <li className="flex items-center gap-2">
                  <Icon name="shield" className="h-4 w-4 text-lime" />
                  7 dias de garantia incondicional
                </li>
                <li className="flex items-center gap-2">
                  <Icon name="refresh" className="h-4 w-4 text-lime" />
                  {paymentMethod === "pix"
                    ? "Pix: 30 dias, sem renovação automática"
                    : "Sem fidelidade: cancele quando quiser"}
                </li>
                <li className="flex items-center gap-2">
                  <Icon name="mail" className="h-4 w-4 text-lime" />
                  Acesso enviado por e-mail após o pagamento
                </li>
              </ul>
            </div>

            <div className="mt-4 rounded-2xl border border-ink/10 bg-white p-5 text-sm text-ink/55">
              <p className="font-semibold text-ink">Precisa de ajuda?</p>
              <p className="mt-1 leading-6">
                Fale com a gente em{" "}
                <a className="underline" href="mailto:contato@usize.app">
                  contato@usize.app
                </a>{" "}
                antes de assinar. Ajudamos a escolher o plano certo.
              </p>
            </div>
          </aside>
        </form>
      </main>

      {pix && plan ? (
        <PixModal
          pix={pix}
          email={form.email}
          planName={plan.name}
          amount={formatBRL(plan.priceCents)}
          onClose={() => setPix(null)}
        />
      ) : null}
    </div>
  );
}

export const getServerSideProps: GetServerSideProps = async () => {
  return { props: { mockMode: isMockPaymentsEnabled() } };
};
