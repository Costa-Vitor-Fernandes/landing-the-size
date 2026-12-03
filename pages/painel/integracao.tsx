import { useState } from "react";
import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { PortalLayout } from "@/components/PortalLayout";
import { Icon } from "@/components/Icons";
import { getRequestBaseUrl } from "@/lib/auth";
import { getPageAccount, loginRedirect } from "@/lib/page-auth";
import { getPlan } from "@/lib/plans";
import { makeAccountSlug } from "@/lib/slug";
import { updateAccount, type Account } from "@/lib/repo";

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

const PLATFORMS = [
  {
    id: "shopify",
    label: "Shopify",
    where: "Tema → Edit code → layout/theme.liquid, antes de </body>",
    detail: "O script detecta produto, imagem e categoria pelo JSON-LD/Open Graph da página.",
  },
  {
    id: "nuvemshop",
    label: "Nuvemshop",
    where: "Layout → layout.tpl, antes de </body>",
    detail: "Funciona no template global; ele só injeta o botão em páginas de produto.",
  },
  {
    id: "tray",
    label: "Tray",
    where: "Layout → layout.twig, antes de </body>",
    detail: "Funciona no template global; nenhuma configuração por produto.",
  },
  {
    id: "woocommerce",
    label: "WooCommerce",
    where: "Aparência → Editor de tema → footer.php, antes de </body>",
    detail: "Também pode entrar via hook wp_footer no functions.php.",
  },
  {
    id: "generico",
    label: "Outro / HTML",
    where: "No template da página de produto ou no layout global, antes de </body>",
    detail: "Qualquer plataforma que permita colar HTML no produto funciona.",
  },
] as const;

export default function IntegracaoPage({
  account: initialAccount,
  baseUrl,
}: {
  account: Account;
  baseUrl: string;
}) {
  const [account, setAccount] = useState(initialAccount);
  const [platform, setPlatform] = useState<(typeof PLATFORMS)[number]["id"]>("shopify");
  const [revealed, setRevealed] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [storeName, setStoreName] = useState(account.storeName);
  const [storeUrl, setStoreUrl] = useState(account.storeUrl || "");
  const [savingStore, setSavingStore] = useState(false);

  const plan = getPlan(account.planId);
  const slug = account.slug || "sua-loja";
  const scriptUrl = `${baseUrl}/api/embed/${slug}`;
  const publicUrl = `${baseUrl}/api/public/${slug}`;
  const scriptTag = `<script src="${scriptUrl}" async data-usize-embed></script>`;
  const currentPlatform = PLATFORMS.find((item) => item.id === platform) || PLATFORMS[0];

  const maskedKey = `${account.apiKey.slice(0, 12)}${"•".repeat(18)}${account.apiKey.slice(-4)}`;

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
        title="Conectar ao e-commerce"
        description="Uma tag no layout global. O script encontra o produto sozinho e abre o provador com a tabela certa."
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
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink/40">Instalação em 1 linha</p>
              <h2 className="mt-1 font-display text-xl font-extrabold">Cole no layout da sua loja</h2>
              <p className="mt-1 max-w-xl text-sm leading-6 text-ink/50">
                Sem configurar produto por produto. O script lê o JSON-LD, Open Graph e
                breadcrumb da página de produto, injeta o botão e abre o provador com a
                tabela da categoria.
              </p>
            </div>
            <span className="rounded-full bg-lime px-3 py-1 text-[11px] font-bold text-ink">
              Marca: {slug}
            </span>
          </div>

          <div className="relative mt-5">
            <pre className="overflow-x-auto rounded-xl bg-ink p-4 pr-20 font-mono text-[12px] leading-6 text-[#D9FF57]">
              {scriptTag}
            </pre>
            <div className="absolute right-2 top-2">
              <CopyButton value={scriptTag} label="Copiar tag" />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {PLATFORMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPlatform(item.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  platform === item.id
                    ? "bg-ink text-cream"
                    : "border border-ink/12 text-ink/55 hover:border-ink/30 hover:text-ink"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="mt-3 rounded-xl bg-cream/60 p-4">
            <p className="text-sm font-semibold text-ink">{currentPlatform.label}</p>
            <p className="mt-1 text-sm leading-6 text-ink/55">{currentPlatform.where}</p>
            <p className="mt-1 text-xs leading-5 text-ink/40">{currentPlatform.detail}</p>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-ink/45">
            <a
              href={scriptUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-ink underline"
            >
              Abrir o script
              <Icon name="external" className="h-3.5 w-3.5" />
            </a>
            {account.storeUrl ? (
              <a
                href={account.storeUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-ink underline"
              >
                Testar na minha loja
                <Icon name="external" className="h-3.5 w-3.5" />
              </a>
            ) : (
              <Link href="#dados-da-loja" className="font-semibold text-ink underline">
                Adicionar URL da loja
              </Link>
            )}
          </div>
        </section>

        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <section className="rounded-[22px] border border-ink/10 bg-white p-5 shadow-card sm:p-6">
            <h2 className="font-display text-lg font-bold">O que o script pega sozinho</h2>
            <ul className="mt-4 space-y-3 text-sm text-ink/60">
              {[
                ["Imagem", "JSON-LD Product, og:image ou seletor do produto"],
                ["Categoria", "JSON-LD category, breadcrumb ou meta product:category"],
                ["Produto", "SKU/productID do JSON-LD ou data-product-id"],
                ["Botão", "Injetado perto do formulário de compra"],
              ].map(([title, text]) => (
                <li key={title} className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-lime">
                    <Icon name="check" className="h-3 w-3" strokeWidth={2.5} />
                  </span>
                  <span>
                    <strong className="text-ink">{title}:</strong> {text}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-4 rounded-xl bg-cream/60 p-3 text-xs leading-5 text-ink/45">
              Precisa de override? A tag aceita{" "}
              <code className="font-mono text-[11px]">data-category</code>,{" "}
              <code className="font-mono text-[11px]">data-image</code>,{" "}
              <code className="font-mono text-[11px]">data-product-id</code> e{" "}
              <code className="font-mono text-[11px]">data-target</code>.
            </p>
          </section>

          <section className="rounded-[22px] border border-ink/10 bg-white p-5 shadow-card sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink/40">Endpoint da marca</p>
                <h2 className="mt-1 font-display text-lg font-bold">Configuração pública</h2>
              </div>
              <CopyButton value={publicUrl} label="Copiar URL" />
            </div>
            <p className="mt-3 text-sm leading-6 text-ink/50">
              O app do provador pode buscar as tabelas desta marca sem receber a chave
              privada. Só dados públicos de catálogo são retornados.
            </p>
            <code className="mt-3 block break-all rounded-xl bg-cream/70 p-3 font-mono text-[11px] text-ink/60">
              GET {publicUrl}
            </code>
            <p className="mt-3 text-xs leading-5 text-ink/40">
              A tag já passa esse endpoint no parâmetro <code className="font-mono">api</code>.
            </p>
            <Link
              href="/painel/medidas"
              className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-ink underline"
            >
              Revisar categorias e tabelas
              <Icon name="arrow-right" className="h-3.5 w-3.5" />
            </Link>
          </section>
        </div>

        <section className="mt-6 rounded-[22px] border border-ink/10 bg-white p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink/40">Integração avançada</p>
              <h2 className="mt-1 font-display text-lg font-bold">API server-to-server</h2>
              <p className="mt-1 text-sm text-ink/50">
                Use a chave privada só no backend da loja. Não coloque no navegador do
                consumidor.
              </p>
            </div>
            <ReportLink />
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
              <button
                type="button"
                onClick={rotateKey}
                disabled={rotating}
                className="inline-flex items-center gap-1.5 rounded-full border border-cream/20 px-3 py-1.5 text-[11px] font-semibold text-cream/75 hover:bg-cream/5 disabled:opacity-50"
              >
                <Icon name="refresh" className={`h-3.5 w-3.5 ${rotating ? "animate-spin" : ""}`} />
                Rotacionar
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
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

          <div className="relative mt-3">
            <pre className="max-h-[220px] overflow-auto rounded-xl bg-ink p-3.5 pr-16 font-mono text-[11px] leading-5 text-cream/80">
{`curl ${baseUrl}/api/tenant/me \\
  -H "X-Api-Key: ${account.apiKey}"`}
            </pre>
            <div className="absolute right-2 top-2">
              <CopyButton value={`curl ${baseUrl}/api/tenant/me \\\n  -H "X-Api-Key: ${account.apiKey}"`} />
            </div>
          </div>
        </section>

        <section id="dados-da-loja" className="mt-6 rounded-[22px] border border-ink/10 bg-white p-5 shadow-card sm:p-6">
          <h2 className="font-display text-lg font-bold">Dados da loja</h2>
          <p className="mt-1 text-sm text-ink/50">Usados no painel, nos e-mails e no suporte.</p>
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
          <p className="mt-3 text-xs leading-5 text-ink/40">
            Plano atual: <strong className="text-ink/60">{plan?.name || account.planId}</strong> ·
            marca pública: <strong className="text-ink/60">{slug}</strong>
          </p>
        </section>
      </PortalLayout>
    </>
  );
}

function ReportLink() {
  return (
    <a
      href="mailto:contato@usize.app?subject=Integra%C3%A7%C3%A3o%20uSize"
      className="text-xs font-semibold text-ink/55 underline hover:text-ink"
    >
      Precisa de ajuda?
    </a>
  );
}

export const getServerSideProps: GetServerSideProps = async (context) => {
  let account = await getPageAccount(context);
  if (!account) return loginRedirect(context);

  if (!account.slug) {
    account =
      (await updateAccount(account.id, {
        slug: makeAccountSlug(account.storeName, account.id),
      })) || account;
  }

  return {
    props: {
      account,
      baseUrl: getRequestBaseUrl(context.req),
    },
  };
};
