import { useState } from "react";
import Link from "next/link";
import { Brand } from "./Brand";
import { Icon } from "./Icons";

const LINKS = [
  { href: "/#como-funciona", label: "Como funciona" },
  { href: "/#recursos", label: "Recursos" },
  { href: "/#planos", label: "Planos" },
  { href: "/#faq", label: "Dúvidas" },
];

export function SiteHeader({ variant = "full" }: { variant?: "full" | "minimal" }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-cream/85 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Brand />

        {variant === "full" ? (
          <>
            <nav className="hidden items-center gap-8 md:flex" aria-label="Principal">
              {LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="text-sm font-medium text-ink/65 transition-colors hover:text-ink"
                >
                  {link.label}
                </Link>
              ))}
            </nav>

            <div className="hidden items-center gap-3 md:flex">
              <Link
                href="/entrar"
                className="rounded-full px-4 py-2 text-sm font-semibold text-ink/70 transition-colors hover:bg-ink/5 hover:text-ink"
              >
                Entrar
              </Link>
              <Link
                href="/assinar?plano=pro"
                className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-cream transition-transform hover:-translate-y-0.5"
              >
                Assinar agora
                <Icon name="arrow-right" className="h-4 w-4" />
              </Link>
            </div>

            <button
              type="button"
              className="grid h-10 w-10 place-items-center rounded-full border border-ink/15 md:hidden"
              onClick={() => setOpen((value) => !value)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Fechar menu" : "Abrir menu"}
            >
              <Icon name={open ? "close" : "menu"} className="h-5 w-5" />
            </button>
          </>
        ) : (
          <div className="flex items-center gap-4">
            <span className="hidden items-center gap-2 text-xs font-medium text-ink/55 sm:flex">
              <Icon name="lock" className="h-4 w-4" />
              Ambiente seguro
            </span>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink/65 hover:text-ink"
            >
              <Icon name="arrow-left" className="h-4 w-4" />
              Voltar ao site
            </Link>
          </div>
        )}
      </div>

      {variant === "full" && open ? (
        <div id="mobile-menu" className="border-t border-ink/10 bg-cream px-5 pb-6 pt-3 md:hidden">
          <nav className="flex flex-col" aria-label="Menu mobile">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="border-b border-ink/5 py-3 text-base font-medium text-ink/75"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/entrar"
              onClick={() => setOpen(false)}
              className="py-3 text-base font-medium text-ink/75"
            >
              Entrar
            </Link>
            <Link
              href="/assinar?plano=pro"
              onClick={() => setOpen(false)}
              className="mt-3 inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-cream"
            >
              Assinar agora
              <Icon name="arrow-right" className="h-4 w-4" />
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
