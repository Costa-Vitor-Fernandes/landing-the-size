import { useState } from "react";
import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { SiteHeader } from "@/components/SiteHeader";
import { Icon } from "@/components/Icons";
import { getPageAccount } from "@/lib/page-auth";

const ERRORS: Record<string, string> = {
  "link-invalido": "O link de acesso está incompleto ou é inválido. Peça um novo abaixo.",
  "link-expirado": "Este link expirou ou já foi usado. Peça um novo abaixo.",
  conta: "Não encontramos a conta deste link. Fale com o suporte.",
};

export default function EntrarPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");
  const [devLink, setDevLink] = useState("");

  const erro = typeof router.query.erro === "string" ? router.query.erro : "";
  const next = typeof router.query.next === "string" ? router.query.next : "/painel";

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStatus("loading");
    setMessage("");
    setDevLink("");

    try {
      const response = await fetch("/api/auth/request-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, next }),
      });
      const data = (await response.json()) as { error?: string; message?: string; devLink?: string };
      if (!response.ok) {
        setMessage(data.error || "Não foi possível enviar o link agora.");
        setStatus("error");
        return;
      }
      setMessage(
        data.message ||
          "Se este e-mail estiver cadastrado, enviamos um link de acesso. Ele vale por 20 minutos."
      );
      if (data.devLink) setDevLink(data.devLink);
      setStatus("sent");
    } catch {
      setMessage("Falha de conexão. Tente novamente.");
      setStatus("error");
    }
  }

  return (
    <div className="min-h-screen bg-cream">
      <Head>
        <title>Entrar no uSize</title>
        <meta name="robots" content="noindex" />
      </Head>
      <SiteHeader variant="minimal" />

      <main className="mx-auto grid max-w-5xl gap-10 px-5 py-12 sm:px-8 sm:py-20 lg:grid-cols-[1fr_0.9fr] lg:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-ink/45">Área do cliente</p>
          <h1 className="mt-3 font-display text-4xl font-extrabold tracking-[-0.04em] sm:text-5xl">
            Entre sem senha.
          </h1>
          <p className="mt-4 max-w-md text-base leading-7 text-ink/60">
            Informe o e-mail que você usou na assinatura. Enviamos um link de uso único
            para abrir o painel com segurança — sem criar senha.
          </p>

          <ul className="mt-8 space-y-3 text-sm text-ink/60">
            <li className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-lime text-ink">
                <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.5} />
              </span>
              Link válido por 20 minutos, de uso único
            </li>
            <li className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-lime text-ink">
                <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.5} />
              </span>
              Sessão segura de 30 dias neste navegador
            </li>
            <li className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-lime text-ink">
                <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.5} />
              </span>
              Nenhuma senha para esquecer
            </li>
          </ul>
        </div>

        <div className="rounded-[24px] border border-ink/10 bg-white p-6 shadow-card sm:p-8">
          {erro && ERRORS[erro] ? (
            <p className="mb-5 flex items-start gap-2 rounded-xl bg-coral/10 p-3 text-sm text-[#8f2f19]">
              <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
              {ERRORS[erro]}
            </p>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-ink/80">
                E-mail da assinatura
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="voce@sualoja.com.br"
                className="min-h-[50px] w-full rounded-xl border border-ink/15 bg-cream/30 px-4 text-sm outline-none transition focus:border-ink focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={status === "loading"}
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-bold text-cream transition-transform hover:-translate-y-0.5 disabled:opacity-50"
            >
              {status === "loading" ? (
                <>
                  <Icon name="loader" className="h-4 w-4 animate-spin" />
                  Enviando…
                </>
              ) : (
                <>
                  Receber link de acesso
                  <Icon name="arrow-right" className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {message ? (
            <div className="mt-5 rounded-xl bg-moss/10 p-4 text-sm leading-6 text-moss">
              <p>{message}</p>
              {devLink ? (
                <a href={devLink} className="mt-2 inline-block break-all font-semibold underline">
                  Abrir link de teste (modo desenvolvimento)
                </a>
              ) : null}
            </div>
          ) : null}

          <p className="mt-6 text-center text-sm text-ink/45">
            Ainda não tem conta?{" "}
            <Link href="/assinar?plano=pro" className="font-semibold text-ink underline">
              Assinar o uSize
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export const getServerSideProps: GetServerSideProps = async (context) => {
  const account = await getPageAccount(context);
  if (account) {
    return { redirect: { destination: "/painel", permanent: false } };
  }
  return { props: {} };
};
