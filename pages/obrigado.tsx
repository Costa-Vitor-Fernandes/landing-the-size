import { useCallback, useEffect, useRef, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { Icon } from "@/components/Icons";

type CheckoutState = "loading" | "pending" | "active" | "inactive" | "missing" | "error";

interface StatusData {
  status?: string;
  hasAccess?: boolean;
  planId?: string;
  storeName?: string;
  currentPeriodEnd?: string | null;
}

export default function ObrigadoPage() {
  const [state, setState] = useState<CheckoutState>("loading");
  const [data, setData] = useState<StatusData | null>(null);
  const [checking, setChecking] = useState(false);
  const attempts = useRef(0);

  const check = useCallback(async () => {
    setChecking(true);
    try {
      const response = await fetch("/api/checkout/status", { cache: "no-store" });

      if (response.status === 401) {
        setState("missing");
        return;
      }
      if (!response.ok) {
        setState((current) => (current === "loading" ? "error" : current));
        return;
      }

      const payload = (await response.json()) as StatusData;
      setData(payload);

      if (payload.hasAccess && payload.status === "active") {
        setState("active");
        return;
      }
      if (payload.status === "canceled" || payload.status === "paused") {
        setState("inactive");
        return;
      }
      setState("pending");
    } catch {
      setState((current) => (current === "loading" ? "error" : current));
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void check();
    const timer = window.setInterval(() => {
      attempts.current += 1;
      if (attempts.current > 40) {
        window.clearInterval(timer);
        return;
      }
      void check();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [check]);

  return (
    <div className="min-h-screen bg-cream">
      <Head>
        <title>Pagamento — uSize</title>
        <meta name="robots" content="noindex" />
      </Head>
      <SiteHeader variant="minimal" />

      <main className="mx-auto flex max-w-2xl flex-col items-center px-5 py-16 text-center sm:py-24">
        {state === "loading" ? (
          <>
            <span className="grid h-16 w-16 place-items-center rounded-full bg-white shadow-card">
              <Icon name="loader" className="h-7 w-7 animate-spin text-ink" />
            </span>
            <h1 className="mt-6 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Verificando seu pagamento…
            </h1>
            <p className="mt-3 max-w-md text-ink/55">
              Só um instante. Estamos confirmando a assinatura com o Mercado Pago.
            </p>
          </>
        ) : null}

        {state === "active" ? (
          <>
            <span className="grid h-16 w-16 place-items-center rounded-full bg-lime shadow-card">
              <Icon name="check" className="h-8 w-8 text-ink" strokeWidth={2.6} />
            </span>
            <h1 className="mt-6 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Assinatura confirmada. Bem-vindo ao uSize!
            </h1>
            <p className="mt-3 max-w-md text-ink/55">
              {data?.storeName ? `A loja ${data.storeName} já está ativa. ` : ""}
              Agora é só cadastrar suas tabelas de medidas e copiar o código de integração.
              Também enviamos um link de acesso para o seu e-mail.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/painel"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-bold text-cream transition-transform hover:-translate-y-0.5"
              >
                Entrar no painel
                <Icon name="arrow-right" className="h-4 w-4" />
              </Link>
              <Link
                href="/painel/medidas"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-ink/15 px-6 py-3 text-sm font-bold text-ink hover:bg-white"
              >
                Cadastrar tabelas
              </Link>
            </div>
          </>
        ) : null}

        {state === "pending" ? (
          <>
            <span className="grid h-16 w-16 place-items-center rounded-full bg-[#FFE7A8] shadow-card">
              <Icon name="refresh" className="h-7 w-7 text-ink" />
            </span>
            <h1 className="mt-6 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Estamos aguardando a confirmação
            </h1>
            <p className="mt-3 max-w-md text-ink/55">
              Assim que o Mercado Pago aprovar o pagamento, sua conta é liberada
              automaticamente. Você pode fechar esta página: também enviamos o acesso
              por e-mail.
            </p>
            <button
              type="button"
              onClick={() => void check()}
              disabled={checking}
              className="mt-8 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-bold text-cream disabled:opacity-50"
            >
              <Icon name="refresh" className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
              Já paguei, verificar agora
            </button>
            <p className="mt-5 text-xs text-ink/40">
              Pagamento em análise pode levar alguns minutos. Precisa de ajuda?{" "}
              <a className="underline" href="mailto:contato@usize.app">
                contato@usize.app
              </a>
            </p>
          </>
        ) : null}

        {state === "inactive" ? (
          <>
            <span className="grid h-16 w-16 place-items-center rounded-full bg-coral/15 shadow-card">
              <Icon name="alert" className="h-7 w-7 text-coral" />
            </span>
            <h1 className="mt-6 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              A assinatura não foi ativada
            </h1>
            <p className="mt-3 max-w-md text-ink/55">
              O pagamento não foi concluído ou a assinatura foi cancelada. Você pode
              tentar novamente com outro cartão ou falar com a gente.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/assinar?plano=pro"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-bold text-cream"
              >
                Tentar novamente
                <Icon name="arrow-right" className="h-4 w-4" />
              </Link>
              <a
                href="mailto:contato@usize.app"
                className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-ink/15 px-6 py-3 text-sm font-bold text-ink hover:bg-white"
              >
                Falar com o suporte
              </a>
            </div>
          </>
        ) : null}

        {state === "missing" ? (
          <>
            <span className="grid h-16 w-16 place-items-center rounded-full bg-white shadow-card">
              <Icon name="mail" className="h-7 w-7 text-ink" />
            </span>
            <h1 className="mt-6 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Confira seu e-mail
            </h1>
            <p className="mt-3 max-w-md text-ink/55">
              Não encontramos uma sessão de compra neste navegador. Se o pagamento foi
              aprovado, enviamos um link de acesso para o e-mail informado. Você também
              pode pedir um novo link.
            </p>
            <Link
              href="/entrar"
              className="mt-8 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-bold text-cream"
            >
              Receber link de acesso
              <Icon name="arrow-right" className="h-4 w-4" />
            </Link>
          </>
        ) : null}

        {state === "error" ? (
          <>
            <span className="grid h-16 w-16 place-items-center rounded-full bg-coral/15 shadow-card">
              <Icon name="alert" className="h-7 w-7 text-coral" />
            </span>
            <h1 className="mt-6 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Não conseguimos verificar agora
            </h1>
            <p className="mt-3 max-w-md text-ink/55">
              Seu pagamento pode ter sido aprovado mesmo assim. Tente novamente ou
              entre com o e-mail usado na compra.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => void check()}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-bold text-cream"
              >
                <Icon name="refresh" className="h-4 w-4" />
                Tentar de novo
              </button>
              <Link
                href="/entrar"
                className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-ink/15 px-6 py-3 text-sm font-bold text-ink hover:bg-white"
              >
                Entrar com e-mail
              </Link>
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
