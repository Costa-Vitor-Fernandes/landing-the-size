import { useMemo, useState } from "react";
import { formatBRL } from "@/lib/plans";
import { Icon } from "./Icons";

const REDUCTION = 0.35;

export function SavingsCalculator() {
  const [orders, setOrders] = useState(400);
  const [ticket, setTicket] = useState(180);
  const [returnRate, setReturnRate] = useState(18);

  const result = useMemo(() => {
    const returns = orders * (returnRate / 100);
    const avoided = returns * REDUCTION;
    const preserved = avoided * ticket;
    return {
      returns: Math.round(returns),
      avoided: Math.round(avoided),
      preserved,
    };
  }, [orders, ticket, returnRate]);

  return (
    <div className="grid overflow-hidden rounded-[24px] border border-ink/10 bg-white shadow-card md:grid-cols-[1fr_0.85fr]">
      <div className="p-5 sm:p-7">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-lime">
            <Icon name="chart" className="h-4 w-4" />
          </span>
          <h3 className="font-display text-lg font-bold">Simule o impacto na sua loja</h3>
        </div>

        <div className="mt-6 space-y-5">
          <label className="block">
            <span className="flex items-center justify-between text-sm font-semibold text-ink/70">
              Pedidos por mês
              <span className="font-display text-base font-extrabold text-ink">{orders}</span>
            </span>
            <input
              type="range"
              min={50}
              max={3000}
              step={50}
              value={orders}
              onChange={(event) => setOrders(Number(event.target.value))}
              className="mt-2 w-full accent-ink"
            />
          </label>

          <label className="block">
            <span className="flex items-center justify-between text-sm font-semibold text-ink/70">
              Ticket médio
              <span className="font-display text-base font-extrabold text-ink">{formatBRL(ticket * 100)}</span>
            </span>
            <input
              type="range"
              min={50}
              max={800}
              step={10}
              value={ticket}
              onChange={(event) => setTicket(Number(event.target.value))}
              className="mt-2 w-full accent-ink"
            />
          </label>

          <label className="block">
            <span className="flex items-center justify-between text-sm font-semibold text-ink/70">
              Taxa de troca atual
              <span className="font-display text-base font-extrabold text-ink">{returnRate}%</span>
            </span>
            <input
              type="range"
              min={5}
              max={40}
              step={1}
              value={returnRate}
              onChange={(event) => setReturnRate(Number(event.target.value))}
              className="mt-2 w-full accent-ink"
            />
          </label>
        </div>
      </div>

      <div className="flex flex-col justify-between gap-5 bg-ink p-5 text-cream sm:p-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-cream/40">
            Cenário com o uSize
          </p>
          <p className="mt-3 font-display text-[40px] font-extrabold leading-none tracking-[-0.04em] text-lime">
            {formatBRL(Math.round(result.preserved) * 100)}
          </p>
          <p className="mt-1 text-sm text-cream/50">em vendas preservadas por mês*</p>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-cream/12 pt-4">
          <div>
            <p className="font-display text-2xl font-extrabold">{result.returns}</p>
            <p className="mt-0.5 text-[11px] leading-4 text-cream/45">trocas por mês hoje</p>
          </div>
          <div>
            <p className="font-display text-2xl font-extrabold text-lime">{result.avoided}</p>
            <p className="mt-0.5 text-[11px] leading-4 text-cream/45">trocas evitadas (estimativa)</p>
          </div>
        </div>

        <p className="text-[10px] leading-4 text-cream/30">
          *Estimativa ilustrativa com redução de 35% nas trocas. Não é garantia de
          resultado. O impacto real depende do mix de produtos e do uso do provador.
        </p>
      </div>
    </div>
  );
}
