import { useState } from "react";
import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { PortalLayout } from "@/components/PortalLayout";
import { Icon } from "@/components/Icons";
import { MeasurementEditor } from "@/components/MeasurementEditor";
import { getPageAccount, loginRedirect } from "@/lib/page-auth";
import { getPlan } from "@/lib/plans";
import { listTables, type Account, type MeasurementTable } from "@/lib/repo";
import { hasAccess } from "@/lib/subscription";

export default function MedidasPage({
  account,
  initialTables,
  canEdit,
  limit,
}: {
  account: Account;
  initialTables: MeasurementTable[];
  canEdit: boolean;
  limit: number | null;
}) {
  const [tables, setTables] = useState<MeasurementTable[]>(initialTables);
  const [editing, setEditing] = useState<MeasurementTable | "new" | null>(null);
  const [error, setError] = useState("");

  const limitReached = limit !== null && tables.length >= limit;

  function handleSaved(table: MeasurementTable) {
    setTables((current) => {
      const exists = current.some((item) => item.id === table.id);
      return exists ? current.map((item) => (item.id === table.id ? table : item)) : [table, ...current];
    });
    setEditing(null);
    setError("");
  }

  async function handleDelete(table: MeasurementTable) {
    const confirmed = window.confirm(
      `Excluir a tabela "${table.name}"? Essa ação não pode ser desfeita.`
    );
    if (!confirmed) return;

    setError("");
    try {
      const response = await fetch(`/api/tables/${table.id}`, { method: "DELETE" });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        setError(data.error || "Não foi possível excluir a tabela.");
        return;
      }
      setTables((current) => current.filter((item) => item.id !== table.id));
      if (editing !== "new" && editing?.id === table.id) setEditing(null);
    } catch {
      setError("Falha de conexão ao excluir.");
    }
  }

  return (
    <>
      <Head>
        <title>Tabelas de medidas — uSize</title>
        <meta name="robots" content="noindex" />
      </Head>
      <PortalLayout
        account={account}
        active="/painel/medidas"
        title="Tabelas de medidas"
        description="Cadastre as medidas que a sua loja já usa. O provador cruza esses dados com as medidas do cliente para recomendar o tamanho."
        action={
          <button
            type="button"
            onClick={() => setEditing("new")}
            disabled={!canEdit || limitReached || editing !== null}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-cream transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon name="plus" className="h-4 w-4" />
            Nova tabela
          </button>
        }
      >
        {!canEdit ? (
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#E8B64B]/40 bg-[#FFF3CE] p-4 text-sm text-[#6b4c00]">
            <Icon name="lock" className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-bold">Edição bloqueada enquanto a assinatura não estiver ativa.</p>
              <p className="mt-0.5 leading-6">
                Você pode visualizar as tabelas existentes.{" "}
                <Link href="/painel/assinatura" className="font-semibold underline">
                  Ver situação da assinatura
                </Link>
                .
              </p>
            </div>
          </div>
        ) : null}

        <div className="mb-5 flex flex-wrap items-center gap-2 text-xs text-ink/45">
          <span className="rounded-full bg-white px-3 py-1.5 font-semibold shadow-card">
            {tables.length} {tables.length === 1 ? "tabela" : "tabelas"}
            {limit !== null ? ` de ${limit}` : " · sem limite"}
          </span>
          {limitReached ? (
            <span className="rounded-full bg-[#FFF3CE] px-3 py-1.5 font-semibold text-[#6b4c00]">
              Limite do plano atingido —{" "}
              <a href="mailto:contato@usize.app?subject=Upgrade%20uSize" className="underline">
                fale com a gente para fazer upgrade
              </a>
            </span>
          ) : null}
        </div>

        {error ? (
          <p role="alert" className="mb-5 flex items-start gap-2 rounded-xl bg-coral/10 p-3 text-sm text-[#8f2f19]">
            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        ) : null}

        {editing ? (
          <div className="mb-6">
            <MeasurementEditor
              key={editing === "new" ? "new" : editing.id}
              initial={editing === "new" ? null : editing}
              onSaved={handleSaved}
              onCancel={() => setEditing(null)}
            />
          </div>
        ) : null}

        {tables.length === 0 && !editing ? (
          <div className="rounded-[22px] border border-dashed border-ink/20 bg-white/60 p-8 text-center sm:p-12">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-lime">
              <Icon name="table" className="h-6 w-6 text-ink" />
            </span>
            <h2 className="mt-4 font-display text-xl font-extrabold">Nenhuma tabela ainda</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-ink/50">
              Crie uma tabela para cada categoria de roupa. Você pode digitar as medidas
              ou colar um CSV direto da sua planilha.
            </p>
            <button
              type="button"
              onClick={() => setEditing("new")}
              disabled={!canEdit}
              className="mt-5 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-ink px-6 py-2.5 text-sm font-bold text-cream disabled:opacity-40"
            >
              <Icon name="plus" className="h-4 w-4" />
              Criar primeira tabela
            </button>
          </div>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-2">
          {tables.map((table) => (
            <article key={table.id} className="rounded-[22px] border border-ink/10 bg-white p-5 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink/35">
                    {table.category}
                  </p>
                  <h2 className="mt-1 truncate font-display text-lg font-extrabold">{table.name}</h2>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(table);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="rounded-full border border-ink/12 px-3 py-1.5 text-xs font-semibold text-ink/65 hover:border-ink/30 hover:text-ink"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(table)}
                    className="grid h-8 w-8 place-items-center rounded-full text-ink/30 hover:bg-coral/10 hover:text-coral"
                    aria-label={`Excluir ${table.name}`}
                  >
                    <Icon name="trash" className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto rounded-xl border border-ink/8">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-cream/60 text-left">
                      <th className="border-b border-ink/8 px-2.5 py-2 font-bold text-ink/45">Tam.</th>
                      {table.columns.map((column) => (
                        <th key={column} className="border-b border-l border-ink/8 px-2.5 py-2 font-semibold text-ink/55">
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.sizes.slice(0, 4).map((size) => (
                      <tr key={size.name} className="odd:bg-white even:bg-cream/20">
                        <td className="border-b border-ink/8 px-2.5 py-1.5 font-bold">{size.name}</td>
                        {size.values.map((value, index) => (
                          <td key={index} className="border-b border-l border-ink/8 px-2.5 py-1.5 text-ink/60">
                            {value || "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-3 flex items-center justify-between text-[11px] text-ink/35">
                <span>
                  {table.sizes.length} {table.sizes.length === 1 ? "tamanho" : "tamanhos"} ·{" "}
                  {table.columns.length} {table.columns.length === 1 ? "medida" : "medidas"}
                </span>
                <span>Atualizada em {formatDate(table.updatedAt)}</span>
              </div>
            </article>
          ))}
        </div>
      </PortalLayout>
    </>
  );
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export const getServerSideProps: GetServerSideProps = async (context) => {
  const account = await getPageAccount(context);
  if (!account) return loginRedirect(context);

  const tables = await listTables(account.id);
  const plan = getPlan(account.planId);

  return {
    props: {
      account: { ...account, apiKey: "" },
      initialTables: tables,
      canEdit: hasAccess(account),
      limit: plan?.maxTables ?? null,
    },
  };
};
