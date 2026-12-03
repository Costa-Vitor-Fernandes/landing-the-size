import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { PortalLayout, StatusPill } from "@/components/PortalLayout";
import { Icon } from "@/components/Icons";
import { getPageAccount, loginRedirect } from "@/lib/page-auth";
import { formatBRL, getPlan } from "@/lib/plans";
import { countTables, type Account } from "@/lib/repo";
import { accessUntil, hasAccess, isMockPaymentsEnabled } from "@/lib/subscription";

export default function PainelPage({
  account,
  tableCount,
  canEdit,
  accessUntil: until,
  mockMode,
}: {
  account: Account;
  tableCount: number;
  canEdit: boolean;
  accessUntil: string | null;
  mockMode: boolean;
}) {
  const plan = getPlan(account.planId);
  const limit = plan?.maxTables ?? null;

  const checklist = [
    {
      done: account.status === "active",
      title: "Assinatura ativa",
      text: "Pagamento confirmado e conta liberada.",
      href: "/painel/assinatura",
      cta: "Ver assinatura",
    },
    {
      done: tableCount > 0,
      title: "Cadastre sua primeira tabela",
      text: "Informe as medidas que a sua loja já usa por tamanho (P, M, G…).",
      href: "/painel/medidas",
      cta: tableCount > 0 ? "Gerenciar tabelas" : "Criar tabela",
    },
    {
      done: Boolean(account.storeUrl),
      title: "Identifique sua loja",
      text: "Adicione a URL da loja para facilitar o suporte e a integração.",
      href: "/painel/integracao",
      cta: "Revisar dados",
    },
    {
      done: false,
      title: "Conecte o provador ao seu site",
      text: "Copie a chave da loja e o endpoint da API para o seu time ou agência.",
      href: "/painel/integracao",
      cta: "Ver integração",
    },
  ];

  return (
    <>
      <Head>
        <title>Painel — uSize</title>
        <meta name="robots" content="noindex" />
      </Head>
      <PortalLayout
        account={account}
        active="/painel"
        title={`Olá, ${account.storeName}`}
        description="Este é o centro de controle do provador virtual da sua loja."
        action={
          <Link
            href="/painel/medidas"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-cream transition-transform hover:-translate-y-0.5"
          >
            <Icon name="plus" className="h-4 w-4" />
            Nova tabela
          </Link>
        }
      >
        {mockMode ? (
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#8B6B2E]/30 bg-[#FFF8E6] p-4 text-sm text-[#6b4c00]">
            <Icon name="alert" className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-bold">Modo de teste (preview)</p>
              <p className="mt-0.5 leading-6">
                A conta foi ativada sem cobrança real. Use este ambiente para validar o
                pós-pagamento, as tabelas e a integração. Em produção o pagamento é real.
              </p>
            </div>
          </div>
        ) : null}

        {account.status !== "active" ? (
          <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-[#E8B64B]/40 bg-[#FFF3CE] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Icon name="alert" className="mt-0.5 h-5 w-5 shrink-0 text-[#8a5a00]" />
              <div className="text-sm text-[#6b4c00]">
                <p className="font-bold">
                  {account.status === "pending"
                    ? "Falta concluir o pagamento"
                    : "Sua assinatura precisa de atenção"}
                </p>
                <p className="mt-0.5 leading-6">
                  {account.status === "pending"
                    ? "Finalize no Mercado Pago para liberar a edição das tabelas."
                    : until
                      ? `Acesso liberado até ${formatDate(until)}. Regularize para não perder o painel.`
                      : "Regularize a assinatura para voltar a editar suas tabelas."}
                </p>
              </div>
            </div>
            {account.mpInitPoint && account.status === "pending" ? (
              <a
                href={account.mpInitPoint}
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-ink px-4 py-2 text-sm font-bold text-cream"
              >
                Concluir pagamento
                <Icon name="external" className="h-3.5 w-3.5" />
              </a>
            ) : (
              <Link
                href="/painel/assinatura"
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center rounded-full bg-ink px-4 py-2 text-sm font-bold text-cream"
              >
                Ver assinatura
              </Link>
            )}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-card">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink/40">Plano</p>
              <StatusPill status={account.status} />
            </div>
            <p className="mt-3 font-display text-xl font-extrabold">{plan?.name || account.planId}</p>
            <p className="mt-1 text-sm text-ink/45">
              {plan ? `${formatBRL(plan.priceCents)}/mês` : "—"}
            </p>
            <Link href="/painel/assinatura" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-ink underline">
              Gerenciar
              <Icon name="arrow-right" className="h-3 w-3" />
            </Link>
          </div>

          <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-card">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink/40">Tabelas</p>
            <p className="mt-3 font-display text-xl font-extrabold">
              {tableCount} {tableCount === 1 ? "tabela" : "tabelas"}{" "}
              <span className="text-base font-semibold text-ink/35">
                {limit === null ? "" : `de ${limit}`}
              </span>
            </p>
            <p className="mt-1 text-sm text-ink/45">
              {limit === null ? "Sem limite de modelagens" : "Modelagens cadastradas"}
            </p>
            <Link href="/painel/medidas" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-ink underline">
              Editar tabelas
              <Icon name="arrow-right" className="h-3 w-3" />
            </Link>
          </div>

          <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-card">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink/40">Integração</p>
            <p className="mt-3 flex items-center gap-2 font-display text-xl font-extrabold">
              <span className="h-2 w-2 rounded-full bg-[#4C9A2A]" />
              Chave ativa
            </p>
            <p className="mt-1 text-sm text-ink/45">API pronta para conectar</p>
            <Link href="/painel/integracao" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-ink underline">
              Ver instruções
              <Icon name="arrow-right" className="h-3 w-3" />
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <section className="rounded-[22px] border border-ink/10 bg-white p-5 shadow-card sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold">Configuração da loja</h2>
              <span className="text-xs font-semibold text-ink/40">
                {checklist.filter((item) => item.done).length} de {checklist.length}
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/8">
              <div
                className="h-full rounded-full bg-ink transition-all"
                style={{ width: `${(checklist.filter((item) => item.done).length / checklist.length) * 100}%` }}
              />
            </div>

            <ul className="mt-5 divide-y divide-ink/8">
              {checklist.map((item) => (
                <li key={item.title} className="flex items-start gap-3 py-3.5">
                  <span
                    className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${
                      item.done ? "bg-lime text-ink" : "border border-ink/15 bg-cream text-ink/30"
                    }`}
                  >
                    <Icon name={item.done ? "check" : "arrow-right"} className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-semibold ${item.done ? "text-ink/45 line-through" : "text-ink"}`}>
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-ink/45">{item.text}</p>
                  </div>
                  <Link
                    href={item.href}
                    className="mt-0.5 shrink-0 text-xs font-bold text-ink underline decoration-ink/20 underline-offset-2 hover:decoration-ink"
                  >
                    {item.cta}
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="flex flex-col justify-between gap-5 rounded-[22px] bg-ink p-6 text-cream shadow-soft">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-cream/40">Próximo passo</p>
              <h2 className="mt-2 font-display text-2xl font-extrabold leading-tight">
                {tableCount > 0
                  ? "Sua loja já tem medidas cadastradas."
                  : "Comece pelas tabelas de medidas."}
              </h2>
              <p className="mt-2 text-sm leading-6 text-cream/55">
                {tableCount > 0
                  ? "Revise as medidas sempre que lançar uma modelagem nova. O provador usa esses dados para recomendar o tamanho."
                  : "Cadastre uma tabela por categoria (blusa, calça, vestido…) e o provador já consegue recomendar o tamanho certo."}
              </p>
            </div>
            <div className="space-y-2 rounded-xl border border-cream/10 bg-cream/[0.04] p-3.5">
              {[
                "Use os mesmos nomes de tamanho do seu site: P, M, G ou 36–48.",
                "Cadastre uma tabela por categoria para não misturar modelagens.",
                "Teste o endpoint antes de publicar o provador na loja.",
              ].map((tip) => (
                <p key={tip} className="flex items-start gap-2 text-[11px] leading-4 text-cream/50">
                  <Icon name="check" className="mt-0.5 h-3 w-3 shrink-0 text-lime" strokeWidth={2.5} />
                  {tip}
                </p>
              ))}
            </div>
            <div className="space-y-3">
              <Link
                href="/painel/medidas"
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-lime px-5 py-2.5 text-sm font-bold text-ink"
              >
                {tableCount > 0 ? "Revisar tabelas" : "Criar primeira tabela"}
                <Icon name="arrow-right" className="h-4 w-4" />
              </Link>
              <Link
                href="/painel/integracao"
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-cream/20 px-5 py-2.5 text-sm font-bold text-cream hover:bg-cream/5"
              >
                Conectar ao e-commerce
              </Link>
            </div>
          </section>
        </div>

        <div className="mt-5 flex flex-col gap-2 rounded-2xl border border-ink/10 bg-white/60 p-4 text-xs text-ink/45 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Conta: <span className="font-semibold text-ink/60">{account.email}</span> · Desde{" "}
            {formatDate(account.createdAt)}
          </p>
          <p>
            Precisa de ajuda?{" "}
            <a href="mailto:contato@usize.app" className="font-semibold text-ink underline">
              contato@usize.app
            </a>
          </p>
        </div>
      </PortalLayout>
    </>
  );
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
}

export const getServerSideProps: GetServerSideProps = async (context) => {
  const account = await getPageAccount(context);
  if (!account) return loginRedirect(context);

  const tableCount = await countTables(account.id);

  return {
    props: {
      account: { ...account, apiKey: "" },
      tableCount,
      canEdit: hasAccess(account),
      accessUntil: accessUntil(account),
      mockMode: isMockPaymentsEnabled(),
    },
  };
};
