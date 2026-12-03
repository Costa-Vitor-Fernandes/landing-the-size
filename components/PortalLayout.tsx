import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { Brand } from "./Brand";
import { Icon, type IconName } from "./Icons";
import { getPlan } from "@/lib/plans";
import type { Account } from "@/lib/repo";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/painel", label: "Visão geral", icon: "dashboard" },
  { href: "/painel/medidas", label: "Tabelas de medidas", icon: "table" },
  { href: "/painel/integracao", label: "Integração", icon: "plug" },
  { href: "/painel/assinatura", label: "Assinatura", icon: "card" },
];

const STATUS_LABEL: Record<string, string> = {
  active: "Ativa",
  pending: "Pagamento pendente",
  past_due: "Pagamento em atraso",
  paused: "Pausada",
  canceled: "Cancelada",
};

export function StatusPill({ status }: { status: string }) {
  const tone =
    status === "active"
      ? "bg-[#DDF3CE] text-[#2F5B1E]"
      : status === "pending"
        ? "bg-[#FFE9B0] text-[#6B4C00]"
        : status === "past_due"
          ? "bg-coral/15 text-[#8f2f19]"
          : "bg-ink/8 text-ink/55";

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${tone}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {STATUS_LABEL[status] || status}
    </span>
  );
}

export function PortalLayout({
  account,
  active,
  title,
  description,
  action,
  children,
}: {
  account: Account;
  active: string;
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const plan = getPlan(account.planId);

  async function logout() {
    setLeaving(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.href = "/";
    }
  }

  return (
    <div className="min-h-screen bg-[#F1EDE3]">
      <header className="sticky top-0 z-30 border-b border-ink/10 bg-cream/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Brand />
            <span className="hidden rounded-full bg-ink/5 px-2.5 py-1 text-[11px] font-semibold text-ink/50 sm:inline">
              Painel
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/painel/assinatura"
              className="hidden items-center gap-2 rounded-full border border-ink/10 bg-white px-3 py-1.5 text-xs font-semibold text-ink/70 transition hover:border-ink/25 sm:flex"
            >
              {plan?.name || account.planId}
              <StatusPill status={account.status} />
            </Link>
            <span className="hidden max-w-[180px] truncate text-xs text-ink/45 md:inline">
              {account.email}
            </span>
            <button
              type="button"
              onClick={() => void logout()}
              disabled={leaving}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-ink/55 transition hover:bg-ink/5 hover:text-ink disabled:opacity-50"
            >
              <Icon name="logout" className="h-4 w-4" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1180px] gap-8 px-4 py-6 sm:px-6 sm:py-8">
        <aside className="hidden w-56 shrink-0 lg:block">
          <nav className="sticky top-24 space-y-1" aria-label="Painel">
            {NAV.map((item) => {
              const isActive = active === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    isActive
                      ? "bg-ink text-cream shadow-card"
                      : "text-ink/60 hover:bg-white hover:text-ink"
                  }`}
                >
                  <Icon name={item.icon} className="h-[18px] w-[18px]" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-8 rounded-2xl border border-ink/10 bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-ink/40">
              <Icon name="mail" className="h-3.5 w-3.5" />
              Suporte
            </p>
            <p className="mt-2 text-sm leading-6 text-ink/55">
              Dúvida na integração? Respondemos em até 1 dia útil.
            </p>
            <a
              href="mailto:contato@usize.app"
              className="mt-3 inline-flex text-sm font-semibold text-ink underline"
            >
              contato@usize.app
            </a>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                {title}
              </h1>
              {description ? (
                <p className="mt-1 max-w-2xl text-sm leading-6 text-ink/50">{description}</p>
              ) : null}
            </div>
            {action ? <div className="shrink-0">{action}</div> : null}
          </div>

          <nav className="no-scrollbar mb-6 flex gap-2 overflow-x-auto lg:hidden" aria-label="Painel mobile">
            {NAV.map((item) => {
              const isActive = active === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold ${
                    isActive ? "bg-ink text-cream" : "border border-ink/10 bg-white text-ink/60"
                  }`}
                >
                  <Icon name={item.icon} className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {children}
        </main>
      </div>
    </div>
  );
}
