export type PlanId = "essencial" | "pro" | "escala";

export interface Plan {
  id: PlanId;
  name: string;
  tagline: string;
  priceCents: number;
  maxTables: number | null;
  maxVisits: number | null;
  features: string[];
  highlighted?: boolean;
  cta: string;
}

export const PLANS: Record<PlanId, Plan> = {
  essencial: {
    id: "essencial",
    name: "Essencial",
    tagline: "Para quem está começando a vender online.",
    priceCents: 7990,
    maxTables: 3,
    maxVisits: 10000,
    features: [
      "3 tabelas de medidas (modelagens)",
      "Até 10.000 visitas por mês",
      "Integração com seu e-commerce",
      "Fita métrica personalizada em PDF",
      "Suporte por e-mail",
    ],
    cta: "Começar com o Essencial",
  },
  pro: {
    id: "pro",
    name: "Pro",
    tagline: "O plano de quem já vende todos os dias.",
    priceCents: 14990,
    maxTables: null,
    maxVisits: 50000,
    features: [
      "Tabelas de medidas ilimitadas",
      "Até 50.000 visitas por mês",
      "Google Analytics integrado",
      "Fita métrica personalizada em PDF",
      "Suporte prioritário",
    ],
    highlighted: true,
    cta: "Assinar o Pro",
  },
  escala: {
    id: "escala",
    name: "Escala",
    tagline: "Para operações com mais de uma loja.",
    priceCents: 24990,
    maxTables: null,
    maxVisits: null,
    features: [
      "Tudo do Pro, sem limite de visitas",
      "Apoio na integração do tema da loja",
      "Design exclusivo do provador, sob demanda",
      "Gerente de conta dedicado",
      "SLA de suporte em até 4h úteis",
    ],
    cta: "Assinar o Escala",
  },
};

export const PLAN_LIST: Plan[] = [PLANS.essencial, PLANS.pro, PLANS.escala];

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(PLANS, value);
}

export function getPlan(value: unknown): Plan | null {
  return isPlanId(value) ? PLANS[value] : null;
}

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function planPriceLabel(plan: Plan): string {
  return `${formatBRL(plan.priceCents)}/mês`;
}

export function planLimitLabel(plan: Plan): string {
  if (plan.maxTables === null) return "Modelagens ilimitadas";
  return `${plan.maxTables} modelagens`;
}
