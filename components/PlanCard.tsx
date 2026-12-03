import Link from "next/link";
import { formatBRL, type Plan } from "@/lib/plans";
import { Icon } from "./Icons";

export function PlanCard({ plan }: { plan: Plan }) {
  const highlighted = Boolean(plan.highlighted);
  return (
    <article
      className={`relative flex flex-col rounded-[24px] border p-6 transition-transform duration-300 hover:-translate-y-1 sm:p-7 ${
        highlighted
          ? "border-ink bg-ink text-cream shadow-soft"
          : "border-ink/12 bg-white text-ink shadow-card"
      }`}
    >
      {highlighted ? (
        <span className="absolute -top-3 left-6 rounded-full bg-lime px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-ink">
          Mais escolhido
        </span>
      ) : null}

      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-2xl font-extrabold tracking-tight">{plan.name}</h3>
          <p className={`mt-1 text-sm leading-6 ${highlighted ? "text-cream/75" : "text-ink/50"}`}>
            {plan.tagline}
          </p>
        </div>
      </div>

      <div className="mt-7 flex items-end gap-1.5">
        <span className="font-display text-[42px] font-extrabold leading-none tracking-[-0.05em]">
          {formatBRL(plan.priceCents).replace("R$", "R$")}
        </span>
        <span className={`pb-1 text-sm ${highlighted ? "text-cream/60" : "text-ink/45"}`}>/mês</span>
      </div>
      <p className={`mt-1 text-xs ${highlighted ? "text-cream/55" : "text-ink/40"}`}>
        Cobrança mensal no cartão · sem fidelidade
      </p>

      <div className={`my-6 h-px w-full ${highlighted ? "bg-cream/15" : "bg-ink/10"}`} />

      <ul className="flex-1 space-y-3.5">
        {plan.features.map((feature) => (
          <li key={feature} className="flex items-start gap-2.5 text-sm leading-6">
            <span
              className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${
                highlighted ? "bg-lime text-ink" : "bg-ink/5 text-ink"
              }`}
            >
              <Icon name="check" className="h-3 w-3" strokeWidth={2.5} />
            </span>
            <span className={highlighted ? "text-cream/85" : "text-ink/70"}>{feature}</span>
          </li>
        ))}
      </ul>

      <Link
        href={`/assinar?plano=${plan.id}`}
        className={`mt-7 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold transition-transform hover:-translate-y-0.5 ${
          highlighted
            ? "bg-lime text-ink"
            : "bg-ink text-cream"
        }`}
      >
        {plan.cta}
        <Icon name="arrow-right" className="h-4 w-4" />
      </Link>

      <p className={`mt-3 text-center text-[11px] ${highlighted ? "text-cream/50" : "text-ink/35"}`}>
        7 dias de garantia · cancele quando quiser
      </p>
    </article>
  );
}
