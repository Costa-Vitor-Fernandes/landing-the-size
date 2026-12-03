import { useState } from "react";
import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { PortalLayout, StatusPill } from "@/components/PortalLayout";
import { Icon } from "@/components/Icons";
import { getPageAccount, loginRedirect } from "@/lib/page-auth";
import { formatBRL, getPlan } from "@/lib/plans";
import type { Account } from "@/lib/repo";
import { accessUntil, hasAccess } from "@/lib/subscription";

export default function AssinaturaPage({
  account: initialAccount,
  accessUntil: initialUntil,
  canAccess,
}: {
  account: Account;
  accessUntil: string | null;
  canAccess: boolean;
}) {
  const [account, setAccount] = useState(initialAccount);
  const [until, setUntil] = useState(initialUntil);
  const [canceled, setCanceled] = useState(account.status === "canceled");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const plan = getPlan(account.planId);
  const active = account.status === "active";
  const mock = account.mpPreapprovalId?.startsWith("mock_");
  const isPix = Boolean(account.mpPaymentId) && !account.mpPreapprovalId;

  async function cancel() {
    const confirmed = window.confirm(
      "Cancelar a assinatura? Você mantém o acesso até o fim do período já pago e não haverá nova cobrança."
    );
    if (!confirmed) return;

    setWorking(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/subscription/cancel", { method: "POST" });
      const data = (await response.json()) as {
        error?: string;
        status?: string;
        accessUntil?: string | null;
      };
      if (!response.ok) {
        setError(data.error || "Não foi possível cancelar agora.");
        return;
      }
      setAccount((current) => ({ ...current, status: (data.status as Account["status"]) || "canceled" }));
      setUntil(data.accessUntil || until);
      setCanceled(true);
      setNotice("Assinatura cancelada. Você não receberá novas cobranças.");
    } catch {
      setError("Falha de conexão ao cancelar. Tente novamente.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <>
      <Head>
        <title>Assinatura — uSize</title>
        <meta name="robots" content="noindex" />
      </Head>
      <PortalLayout
        account={account}
        active="/painel/assinatura"
        title="Assinatura"
        description="Acompanhe o plano, o status do pagamento e o acesso da sua loja."
      >
        {notice ? (
          <p className="mb-4 flex items-center gap-2 rounded-xl bg-moss/10 p-3 text-sm text-moss">
            <Icon name="check" className="h-4 w-4 shrink-0" />
            {notice}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="mb-4 flex items-start gap-2 rounded-xl bg-coral/10 p-3 text-sm text-[#8f2f19]">
            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        ) : null}

        <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-[22px] border border-ink/10 bg-white p-5 shadow-card sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink/40">Plano atual</p>
                <h2 className="mt-1 font-display text-2xl font-extrabold">{plan?.name || account.planId}</h2>
                <p className="mt-1 text-sm text-ink/50">{plan?.tagline}</p>
              </div>
              <StatusPill status={account.status} />
            </div>

            <div className="mt-5 flex items-end gap-1.5 border-t border-ink/8 pt-5">
              <span className="font-display text-4xl font-extrabold tracking-tight">
                {plan ? formatBRL(plan.priceCents) : "—"}
              </span>
              <span className="pb-1 text-sm text-ink/40">{isPix ? "/30 dias" : "/mês"}</span>
            </div>
            <p className="mt-1 text-xs text-ink/40">
              {isPix
                ? "Pagamento único via Pix · 30 dias · sem renovação automática"
                : "Cobrança recorrente no cartão via Mercado Pago · sem fidelidade"}
            </p>

            <ul className="mt-5 space-y-2.5 text-sm text-ink/65">
              {(plan?.features || []).map((feature) => (
                <li key={feature} className="flex items-start gap-2.5">
                  <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-[#4C9A2A]" strokeWidth={2.5} />
                  {feature}
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-wrap gap-2">
              <a
                href="mailto:contato@usize.app?subject=Alterar%20plano%20uSize"
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-ink/15 px-4 py-2 text-xs font-bold text-ink hover:bg-cream"
              >
                Mudar de plano
                <Icon name="arrow-right" className="h-3.5 w-3.5" />
              </a>
              {!canAccess || canceled ? (
                <Link
                  href={`/assinar?plano=${account.planId}`}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-bold text-cream"
                >
                  Reativar assinatura
                </Link>
              ) : null}
            </div>
          </section>

          <section className="rounded-[22px] border border-ink/10 bg-white p-5 shadow-card sm:p-6">
            <h2 className="font-display text-lg font-bold">Situação do pagamento</h2>
            <dl className="mt-4 space-y-4 text-sm">
              <div className="flex items-start justify-between gap-4 border-b border-ink/8 pb-3">
                <dt className="text-ink/45">Status</dt>
                <dd><StatusPill status={account.status} /></dd>
              </div>
              <div className="flex items-start justify-between gap-4 border-b border-ink/8 pb-3">
                <dt className="text-ink/45">Próxima cobrança</dt>
                <dd className="text-right font-semibold">
                  {isPix ? "— (Pix não renova)" : active && account.currentPeriodEnd ? formatDate(account.currentPeriodEnd) : "—"}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 border-b border-ink/8 pb-3">
                <dt className="text-ink/45">Acesso até</dt>
                <dd className="text-right font-semibold">{until ? formatDate(until) : active ? "Renovação automática" : "—"}</dd>
              </div>
              <div className="flex items-start justify-between gap-4 border-b border-ink/8 pb-3">
                <dt className="text-ink/45">Meio de pagamento</dt>
                <dd className="text-right font-semibold">
                  {mock ? "Simulado (desenvolvimento)" : isPix ? "Pix (30 dias)" : "Cartão via Mercado Pago"}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-ink/45">E-mail da conta</dt>
                <dd className="max-w-[220px] break-all text-right font-semibold">{account.email}</dd>
              </div>
            </dl>

            {active && !isPix ? (
              <button
                type="button"
                onClick={() => void cancel()}
                disabled={working}
                className="mt-6 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full border border-coral/30 px-4 py-2 text-xs font-bold text-[#8f2f19] transition hover:bg-coral/5 disabled:opacity-50"
              >
                {working ? <Icon name="loader" className="h-4 w-4 animate-spin" /> : null}
                Cancelar assinatura
              </button>
            ) : null}

            <p className="mt-3 text-[11px] leading-5 text-ink/40">
              {isPix
                ? `Este acesso foi pago via Pix e vale até ${until ? formatDate(until) : "o fim do período"}. Pix não renova automaticamente; gere outro para continuar.`
                : `O cancelamento vale para as próximas cobranças. Você continua com acesso até ${
                    until ? formatDate(until) : "o fim do período pago"
                  }.`}{" "}
              Dúvidas sobre a cobrança?{" "}
              <a href="mailto:contato@usize.app" className="underline">
                fale com a gente
              </a>
              .
            </p>
          </section>
        </div>

        <section className="mt-5 rounded-[22px] border border-ink/10 bg-white/60 p-5 text-sm leading-6 text-ink/50">
          <h2 className="font-display text-base font-bold text-ink">Como funciona a cobrança</h2>
          {isPix ? (
            <p className="mt-2">
              Este acesso foi comprado via Pix e vale por 30 dias, sem renovação
              automática. Para continuar depois do vencimento, gere um novo Pix em
              <Link href="/assinar" className="mx-1 font-semibold underline">
                /assinar
              </Link>
              ou mude para o cartão recorrente.
            </p>
          ) : (
            <p className="mt-2">
              A assinatura é mensal e renovada automaticamente no cartão cadastrado no
              Mercado Pago. Você pode cancelar quando quiser; não há multa nem fidelidade.
              Se o pagamento falhar, avisamos por e-mail e mantemos um prazo de tolerância
              antes de bloquear a edição das tabelas.
            </p>
          )}
        </section>
      </PortalLayout>
    </>
  );
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
}

export const getServerSideProps: GetServerSideProps = async (context) => {
  const account = await getPageAccount(context);
  if (!account) return loginRedirect(context);

  return {
    props: {
      account: { ...account, apiKey: "" },
      accessUntil: accessUntil(account),
      canAccess: hasAccess(account),
    },
  };
};
