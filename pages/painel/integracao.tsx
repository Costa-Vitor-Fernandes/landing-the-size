import { useMemo, useState } from "react";
import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { PortalLayout } from "@/components/PortalLayout";
import { Icon } from "@/components/Icons";
import { getBaseUrl } from "@/lib/auth";
import { getPageAccount, loginRedirect } from "@/lib/page-auth";
import { getPlan } from "@/lib/plans";
import type { Account } from "@/lib/repo";

function CopyButton({ value, label = "Copiar" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        } catch {
          // Navegadores sem clipboard API: seleciona o texto manualmente.
        }
      }}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-ink/12 bg-white px-3 py-1.5 text-[11px] font-semibold text-ink/60 transition hover:border-ink/30 hover:text-ink"
    >
      <Icon name={copied ? "check" : "copy"} className="h-3.5 w-3.5" />
      {copied ? "Copiado" : label}
    </button>
  );
}

export default function IntegracaoPage({
  account: initialAccount,
  baseUrl,
}: {
  account: Account;
  baseUrl: string;
}) {
  const [account, setAccount] = useState(initialAccount);
  const [revealed, setRevealed] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [storeName, setStoreName] = useState(account.storeName);
  const [storeUrl, setStoreUrl] = useState(account.storeUrl || "");
  const [savingStore, setSavingStore] = useState(false);

  const plan = getPlan(account.planId);
  const maskedKey = useMemo(
    () => `${account.apiKey.slice(0, 12)}${"•".repeat(18)}${account.apiKey.slice(-4)}`,
    [account.apiKey]
  );

  const curlSnippet = `curl ${baseUrl}/api/tenant/me \\
  -H "X-Api-Key: ${account.apiKey}"`;

  const jsSnippet = `const response = await fetch("${baseUrl}/api/tenant/me", {
  headers: { "X-Api-Key": "SUA_CHAVE_DA_LOJA" },
});

if (!response.ok) {
  throw new Error("Não foi possível carregar as tabelas");
}

const { account, tables } = await response.json();
// tables: [{ id, name, category, columns, sizes }]`;

  const exampleSnippet = `{
  "account": {
    "id": "…",
    "storeName": "${account.storeName}",
    "planId": "${account.planId}",
    "planName": "${plan?.name || account.planId}",
    "status": "${account.status}",
    "limits": { "maxTables": ${plan?.maxTables === null ? "null" : plan?.maxTables ?? "null"}, "maxVisits": ${
      plan?.maxVisits === null ? "null" : plan?.maxVisits ?? "null"
    } }
  },
  "tables": [
    {
      "name": "Camisetas básicas",
      "category": "Blusa / Camiseta",
      "columns": ["Busto", "Cintura", "Quadril"],
      "sizes": [
        { "name": "P", "values": ["88", "70", "96"] },
        { "name": "M", "values": ["94", "76", "102"] }
      ]
    }
  ]
}`;

  async function rotateKey() {
    const confirmed = window.confirm(
      "Gerar uma nova chave? A chave atual deixa de funcionar imediatamente e você precisará atualizá-la na sua loja."
    );
    if (!confirmed) return;

    setRotating(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/account/rotate-key", { method: "POST" });
      const data = (await response.json()) as { apiKey?: string; error?: string };
      if (!response.ok || !data.apiKey) {
        setError(data.error || "Não foi possível gerar a nova chave.");
        return;
      }
      setAccount((current) => ({ ...current, apiKey: data.apiKey as string }));
      setRevealed(true);
      setNotice("Nova chave gerada. Atualize a chave na sua loja.");
    } catch {
      setError("Falha de conexão ao gerar a chave.");
    } finally {
      setRotating(false);
    }
  }

  async function saveStore(event: React.FormEvent) {
    event.preventDefault();
    setSavingStore(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/account/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeName, storeUrl }),
      });
      const data = (await response.json()) as { account?: Account; error?: string };
      if (!response.ok || !data.account) {
        setError(data.error || "Não foi possível salvar os dados da loja.");
        return;
      }
      setAccount((current) => ({ ...current, ...data.account }));
      setNotice("Dados da loja atualizados.");
    } catch {
      setError("Falha de conexão ao salvar.");
    } finally {
      setSavingStore(false);
    }
  }

  return (
    <>
      <Head>
        <title>Integração — uSize</title>
        <meta name="robots" content="noindex" />
      </Head>
      <PortalLayout
        account={account}
        active="/painel/integracao"
        title="Integração"
        description="Use a chave da loja para que o provador carregue as tabelas de medidas do seu e-commerce."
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

        <section className="rounded-[22px] border border-ink/10 bg-white p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink/40">Chave da loja</p>
              <h2 className="mt-1 font-display text-lg font-bold">Sua credencial de acesso</h2>
            </div>
            <button
              type="button"
              onClick={rotateKey}
              disabled={rotating}
              className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 px-3 py-2 text-xs font-semibold text-ink/60 hover:border-ink/30 hover:text-ink disabled:opacity-50"
            >
              <Icon name="refresh" className={`h-3.5 w-3.5 ${rotating ? "animate-spin" : ""}`} />
              Gerar nova chave
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-2 rounded-xl bg-ink p-4 text-cream sm:flex-row sm:items-center">
            <code className="min-w-0 flex-1 break-all font-mono text-xs leading-6 sm:text-[13px]">
              {revealed ? account.apiKey : maskedKey}
            </code>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={() => setRevealed((value) => !value)}
                className="inline-flex items-center gap-1.5 rounded-full border border-cream/20 px-3 py-1.5 text-[11px] font-semibold text-cream/75 hover:bg-cream/5"
              >
                <Icon name={revealed ? "eye-off" : "eye"} className="h-3.5 w-3.5" />
                {revealed ? "Ocultar" : "Mostrar"}
              </button>
              <CopyButton value={account.apiKey} />
            </div>
          </div>
          <p className="mt-2 text-xs leading-5 text-ink/40">
            Trate esta chave como uma senha. Ela identifica a sua loja e libera a leitura das
            tabelas pelo app. Não use no navegador do cliente final: faça a chamada no servidor.
          </p>
        </section>

        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <section className="rounded-[22px] border border-ink/10 bg-white p-5 shadow-card sm:p-6">
            <h2 className="font-display text-lg font-bold">1. Endpoint</h2>
            <p className="mt-1 text-sm leading-6 text-ink/50">
              Retorne as tabelas para o app do provador. A resposta já vem pronta para
              usar na recomendação.
            </p>
            <div className="mt-4 space-y-2">
              <div className="rounded-xl border border-ink/10 bg-cream/40 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-[#DDF3CE] px-1.5 py-0.5 text-[10px] font-bold text-[#2F5B1E]">GET</span>
                  <code className="min-w-0 flex-1 truncate font-mono text-xs text-ink/70">/api/tenant/me</code>
                  <CopyButton value={`${baseUrl}/api/tenant/me`} />
                </div>
              </div>
              <div className="rounded-xl border border-ink/10 bg-cream/40 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-[#FFE9B0] px-1.5 py-0.5 text-[10px] font-bold text-[#6B4C00]">AUTH</span>
                  <code className="min-w-0 flex-1 truncate font-mono text-xs text-ink/70">X-Api-Key</code>
                  <CopyButton value="X-Api-Key" />
                </div>
              </div>
            </div>

            <h3 className="mt-6 text-xs font-bold uppercase tracking-[0.14em] text-ink/40">Exemplo cURL</h3>
            <div className="relative mt-2">
              <pre className="overflow-x-auto rounded-xl bg-ink p-3.5 pr-16 font-mono text-[11px] leading-5 text-cream/80">
                {curlSnippet}
              </pre>
              <div className="absolute right-2 top-2">
                <CopyButton value={curlSnippet} />
              </div>
            </div>
          </section>

          <section className="rounded-[22px] border border-ink/10 bg-white p-5 shadow-card sm:p-6">
            <h2 className="font-display text-lg font-bold">2. No seu e-commerce</h2>
            <p className="mt-1 text-sm leading-6 text-ink/50">
              O app do provador precisa receber a lista de tabelas e as medidas. Faça a
              chamada no backend e envie os dados para o front-end.
            </p>
            <div className="relative mt-4">
              <pre className="max-h-[320px] overflow-auto rounded-xl bg-ink p-3.5 pr-16 font-mono text-[11px] leading-5 text-cream/80">
                {jsSnippet}
              </pre>
              <div className="absolute right-2 top-2">
                <CopyButton value={jsSnippet} />
              </div>
            </div>
            <p className="mt-3 text-xs leading-5 text-ink/40">
              Se você usa Shopify, Nuvemshop, WooCommerce ou Tray, fale com a gente:
              ajudamos a ligar o provador no tema da sua loja.
            </p>
          </section>
        </div>

        <section className="mt-6 rounded-[22px] border border-ink/10 bg-white p-5 shadow-card sm:p-6">
          <h2 className="font-display text-lg font-bold">Exemplo de resposta</h2>
          <div className="relative mt-3">
            <pre className="max-h-[360px] overflow-auto rounded-xl bg-[#171713] p-4 pr-16 font-mono text-[11px] leading-5 text-[#C9E7A4]">
              {exampleSnippet}
            </pre>
            <div className="absolute right-2 top-2">
              <CopyButton value={exampleSnippet} />
            </div>
          </div>
          <div className="mt-4 grid gap-3 text-xs leading-5 text-ink/45 sm:grid-cols-3">
            <p>
              <span className="font-bold text-ink/60">402:</span> assinatura inativa. O app
              deve esconder o provador.
            </p>
            <p>
              <span className="font-bold text-ink/60">401:</span> chave inválida ou
              ausente.
            </p>
            <p>
              <span className="font-bold text-ink/60">Cache:</span> guarde por alguns
              minutos para não chamar a API a cada visita.
            </p>
          </div>
        </section>

        <section className="mt-6 rounded-[22px] border border-ink/10 bg-white p-5 shadow-card sm:p-6">
          <h2 className="font-display text-lg font-bold">Dados da loja</h2>
          <p className="mt-1 text-sm text-ink/50">
            Usados no painel, nos e-mails e no suporte.
          </p>
          <form onSubmit={saveStore} className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div>
              <label htmlFor="store-name" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-ink/45">
                Nome da loja
              </label>
              <input
                id="store-name"
                type="text"
                required
                maxLength={80}
                value={storeName}
                onChange={(event) => setStoreName(event.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-ink/15 bg-cream/30 px-3.5 text-sm outline-none focus:border-ink focus:bg-white"
              />
            </div>
            <div>
              <label htmlFor="store-url" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-ink/45">
                URL da loja
              </label>
              <input
                id="store-url"
                type="text"
                inputMode="url"
                value={storeUrl}
                onChange={(event) => setStoreUrl(event.target.value)}
                placeholder="https://sualoja.com.br"
                className="min-h-[44px] w-full rounded-xl border border-ink/15 bg-cream/30 px-3.5 text-sm outline-none focus:border-ink focus:bg-white"
              />
            </div>
            <button
              type="submit"
              disabled={savingStore}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-bold text-cream disabled:opacity-50"
            >
              {savingStore ? <Icon name="loader" className="h-4 w-4 animate-spin" /> : null}
              Salvar
            </button>
          </form>
        </section>

        <div className="mt-5 flex flex-col gap-2 rounded-2xl border border-ink/10 bg-white/60 p-4 text-xs text-ink/45 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Sua API responde em{" "}
            <a href={`${baseUrl}/api/tenant/me`} target="_blank" rel="noreferrer" className="font-semibold text-ink underline">
              {baseUrl}/api/tenant/me
            </a>
          </p>
          <Link href="/painel/medidas" className="font-semibold text-ink underline">
            Revisar tabelas
          </Link>
        </div>
      </PortalLayout>
    </>
  );
}

export const getServerSideProps: GetServerSideProps = async (context) => {
  const account = await getPageAccount(context);
  if (!account) return loginRedirect(context);
  return {
    props: {
      account,
      baseUrl: getBaseUrl(),
    },
  };
};
