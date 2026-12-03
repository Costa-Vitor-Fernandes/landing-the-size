import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Icon, type IconName } from "@/components/Icons";
import { PlanCard } from "@/components/PlanCard";
import { DemoLauncher } from "@/components/DemoLauncher";
import { SavingsCalculator } from "@/components/SavingsCalculator";
import { Faq } from "@/components/Faq";
import ContactForm from "@/components/ContactForm";
import InfiniteLooper from "@/components/InfiniteLooper";
import { PLAN_LIST } from "@/lib/plans";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://usize.vercel.app").replace(/\/+$/, "");

const PARTNER_LOGOS = [  { src: "/integra/Shopify-Logo.png", alt: "Shopify" },
  { src: "/integra/nuvemshop.png", alt: "Nuvemshop" },
  { src: "/integra/woocomerce_trans.png", alt: "WooCommerce" },
  { src: "/integra/wp.png", alt: "WordPress" },
  { src: "/integra/tray.png", alt: "Tray" },
  { src: "/integra/magento.png", alt: "Magento" },
];

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "ruler",
    title: "Tabelas por categoria",
    text: "Cadastre blusa, calça, vestido e o que mais vender. Digite ou importe o CSV da sua planilha.",
  },
  {
    icon: "sparkles",
    title: "Recomendação por medidas",
    text: "O provador cruza as medidas do cliente com a sua tabela e devolve o tamanho ideal, não um chute.",
  },
  {
    icon: "plug",
    title: "Integração via API",
    text: "Um endpoint e uma chave de loja. Seu time conecta ao e-commerce sem instalar nada pesado.",
  },
  {
    icon: "download",
    title: "Fita métrica com sua marca",
    text: "PDF para o cliente imprimir e montar em casa. Quem não sabe as medidas consegue medir.",
  },
  {
    icon: "dashboard",
    title: "Painel simples de verdade",
    text: "Edite tabelas, gere a chave, acompanhe a assinatura. Sem menu escondido nem treinamento.",
  },
  {
    icon: "shield",
    title: "Privacidade desde o início",
    text: "Consentimento, política clara e dados usados só para a recomendação. Feito para a LGPD.",
  },
];

const STEPS = [
  {
    number: "01",
    title: "Cadastre as tabelas da loja",
    text: "Você informa as medidas reais de cada tamanho. Pode colar o CSV que já existe na sua planilha.",
  },
  {
    number: "02",
    title: "Cliente informa as medidas",
    text: "Na página do produto, o cliente digita busto, cintura e quadril — ou usa a fita métrica em PDF.",
  },
  {
    number: "03",
    title: "O tamanho certo, na hora",
    text: "O provador compara com a sua tabela e mostra o tamanho recomendado, com margem de conforto.",
  },
];

export default function Home() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "uSize",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description:
      "Provador virtual para e-commerce de moda: recomenda o tamanho ideal a partir das tabelas de medidas da loja.",
    offers: PLAN_LIST.map((plan) => ({
      "@type": "Offer",
      name: plan.name,
      price: (plan.priceCents / 100).toFixed(2),
      priceCurrency: "BRL",
      description: plan.tagline,
    })),
  };

  return (
    <div className="bg-cream">
      <Head>
        <title>uSize — O tamanho certo na primeira compra</title>
        <meta
          name="description"
          content="Provador virtual para e-commerce de moda. Use as tabelas de medidas da sua loja para recomendar o tamanho ideal e reduzir trocas. Assine online, sem instalação."
        />
        <link rel="canonical" href={`${SITE_URL}/`} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </Head>

      <SiteHeader />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-ink/10">
          <div
            className="pointer-events-none absolute inset-0 bg-grid-warm bg-grid opacity-60 [mask-image:radial-gradient(ellipse_at_top,black_35%,transparent_75%)]"
            aria-hidden="true"
          />
          <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 pb-14 pt-12 sm:px-8 sm:pb-20 sm:pt-16 lg:grid-cols-[1.06fr_0.94fr] lg:gap-6 lg:pb-24 lg:pt-20">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-ink/12 bg-white/70 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.13em] text-ink/55 backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-[#4C9A2A]" />
                Provador virtual para moda
              </div>

              <h1 className="mt-5 font-display text-[40px] font-extrabold leading-[0.95] tracking-[-0.05em] text-ink sm:text-[64px] lg:text-[72px]">
                O tamanho certo{" "}
                <br className="hidden sm:block" />
                na{" "}
                <span className="relative inline-block">
                  <span className="absolute inset-x-0 bottom-1 top-[58%] -z-0 -rotate-1 rounded-sm bg-lime" aria-hidden="true" />
                  <span className="relative">primeira compra.</span>
                </span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-7 text-ink/60 sm:text-lg sm:leading-8">
                O uSize usa as tabelas de medidas da sua loja para recomendar o
                tamanho ideal a cada cliente, direto na página do produto. Menos
                trocas, menos frete reverso e mais confiança para comprar.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/assinar?plano=pro"
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-ink px-7 py-3.5 text-sm font-bold text-cream shadow-soft transition-transform hover:-translate-y-0.5"
                >
                  Assinar agora
                  <Icon name="arrow-right" className="h-4 w-4" />
                </Link>
                <DemoLauncher
                  label="Ver demonstração"
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full border border-ink/15 bg-white/60 px-7 py-3.5 text-sm font-bold text-ink backdrop-blur transition hover:border-ink/30 hover:bg-white"
                />
              </div>

              <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-ink/45">
                <span className="flex items-center gap-1.5">
                  <Icon name="check" className="h-3.5 w-3.5 text-[#4C9A2A]" strokeWidth={2.5} />
                  7 dias de garantia
                </span>
                <span className="flex items-center gap-1.5">
                  <Icon name="check" className="h-3.5 w-3.5 text-[#4C9A2A]" strokeWidth={2.5} />
                  Sem fidelidade
                </span>
                <span className="flex items-center gap-1.5">
                  <Icon name="check" className="h-3.5 w-3.5 text-[#4C9A2A]" strokeWidth={2.5} />
                  Integração assistida
                </span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[460px] lg:max-w-none">
              <div className="absolute left-1/2 top-1/2 h-[360px] w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-lime/70 blur-3xl" aria-hidden="true" />
              <div className="relative mx-auto flex w-fit rotate-[-2deg] items-center justify-center py-6">
                <div className="relative aspect-[351/635] w-[248px] overflow-hidden rounded-[36px] shadow-[0_50px_90px_-35px_rgba(17,17,16,0.55)] sm:w-[286px]">
                  <Image
                    src="/dollPage_phonenew.gif"
                    alt="Provador virtual uSize mostrando a recomendação de tamanho"
                    fill
                    unoptimized
                    priority
                    sizes="(max-width: 640px) 248px, 286px"
                    className="object-cover"
                  />
                  <Image
                    src="/blankPhone.png"
                    alt=""
                    fill
                    priority
                    sizes="(max-width: 640px) 248px, 286px"
                    className="pointer-events-none z-10 object-cover"
                  />
                </div>

                <div className="absolute -left-4 top-14 z-20 animate-float rounded-2xl border border-ink/10 bg-white p-3 shadow-soft sm:-left-10 sm:p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink/40">Recomendado</p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-ink font-display text-base font-extrabold text-lime">
                      M
                    </span>
                    <div className="text-[11px] leading-4">
                      <p className="font-semibold text-ink">Caimento ideal</p>
                      <p className="text-ink/45">baseado nas medidas</p>
                    </div>
                  </div>
                </div>

                <div
                  className="absolute -right-2 bottom-20 z-20 rotate-2 rounded-2xl border border-ink/10 bg-white p-3 shadow-soft sm:-right-6 sm:p-3.5"
                  style={{ animationDelay: "1.2s" }}
                >
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink/40">Trocas</p>
                  <p className="mt-0.5 font-display text-xl font-extrabold text-ink">
                    −38%<span className="ml-1 text-[10px] font-semibold text-ink/35">potencial</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Logos */}
        <section className="border-b border-ink/10 bg-cream py-8">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <p className="text-center text-[11px] font-bold uppercase tracking-[0.18em] text-ink/35">
              Integra com as plataformas que a sua loja já usa
            </p>
          </div>
          <div className="mt-5">
            <InfiniteLooper speed={32} direction="left">
              {PARTNER_LOGOS.map((logo) => (
                <div key={logo.src} className="mx-5 flex h-14 w-36 items-center justify-center sm:mx-8 sm:w-44">
                  <Image
                    src={logo.src}
                    alt={logo.alt}
                    width={150}
                    height={44}
                    className="h-8 w-auto max-w-[130px] object-contain opacity-55 transition hover:opacity-90 sm:h-9"
                  />
                </div>
              ))}
            </InfiniteLooper>
          </div>
        </section>

        {/* Problem / outcome */}
        <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-16">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-ink/40">O problema não é a cliente</p>
              <h2 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-[-0.035em] sm:text-5xl">
                Toda troca custa duas vezes: no frete e na confiança.
              </h2>
              <p className="mt-4 max-w-lg text-base leading-7 text-ink/55">
                Quem compra online não consegue provar. Quando o tamanho vem errado,
                a loja paga o frete reverso, perde margem e corre o risco de perder a
                cliente. O uSize resolve isso com a informação que a sua loja já tem:
                as medidas.
              </p>
              <Link
                href="/#como-funciona"
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-ink underline decoration-ink/20 underline-offset-4 hover:decoration-ink"
              >
                Ver como funciona
                <Icon name="arrow-right" className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-[22px] border border-ink/10 bg-white p-5 shadow-card">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink/35">Sem o uSize</p>
                <ul className="mt-3 space-y-3 text-sm text-ink/55">
                  {[
                    "Cliente escolhe no chute e pede dois tamanhos",
                    "Troca, frete reverso e estoque parado",
                    "Tabela de medidas escondida no rodapé",
                    "Atendimento repetindo as mesmas medidas",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-coral" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-[22px] bg-ink p-5 text-cream shadow-soft">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-lime">Com o uSize</p>
                <ul className="mt-3 space-y-3 text-sm text-cream/75">
                  {[
                    "Tamanho recomendado a partir da sua tabela",
                    "Menos troca e menos frete reverso",
                    "Provador no lugar certo: página do produto",
                    "Cliente compra com segurança na primeira vez",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-lime" strokeWidth={2.5} />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-[22px] border border-ink/10 bg-white p-5 shadow-card sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-lime">
                      <Icon name="ruler" className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-sm font-bold">Funciona com a tabela que você já tem</p>
                      <p className="text-xs text-ink/45">P, M, G ou numeração 36–48. Você decide as colunas.</p>
                    </div>
                  </div>
                  <Link href="/assinar?plano=essencial" className="text-xs font-bold text-ink underline">
                    Começar com 3 tabelas
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="como-funciona" className="border-y border-ink/10 bg-[#EFEADD]">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-ink/40">Como funciona</p>
              <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.035em] sm:text-5xl">
                Três passos. Nenhum projeto de seis meses.
              </h2>
              <p className="mt-4 text-base leading-7 text-ink/55">
                Você configura uma vez. O provador usa os dados todos os dias, na
                página de cada produto.
              </p>
            </div>

            <div className="mt-12 grid gap-4 md:grid-cols-3">
              {STEPS.map((step, index) => (
                <div
                  key={step.number}
                  className="relative flex flex-col rounded-[24px] border border-ink/10 bg-white p-6 shadow-card"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-4xl font-extrabold tracking-[-0.05em] text-ink/15">
                      {step.number}
                    </span>
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-lime">
                      <Icon name={index === 0 ? "table" : index === 1 ? "ruler" : "sparkles"} className="h-5 w-5" />
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-xl font-extrabold">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-ink/55">{step.text}</p>
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-col items-center justify-between gap-4 rounded-[24px] border border-ink/10 bg-white/60 p-5 sm:flex-row sm:p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-cream">
                  <Icon name="plug" className="h-5 w-5" />
                </span>
                <p className="text-sm leading-6 text-ink/60">
                  <span className="font-bold text-ink">Já tem e-commerce?</span> A integração é via API,
                  com uma chave por loja. A gente ajuda o seu time a ligar.
                </p>
              </div>
              <DemoLauncher
                label="Testar o provador"
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-cream"
              />
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="recursos" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-ink/40">Recursos</p>
              <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.035em] sm:text-5xl">
                Tudo que o provador precisa. Nada que atrapalha.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-ink/50">
              Um produto enxuto para lojas de moda que querem vender com mais
              assertividade — sem aumentar o time de tecnologia.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <article
                key={feature.title}
                className="group rounded-[22px] border border-ink/10 bg-white p-6 shadow-card transition-transform duration-300 hover:-translate-y-1"
              >
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-cream text-ink transition-colors group-hover:bg-lime">
                  <Icon name={feature.icon} className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-display text-lg font-extrabold">{feature.title}</h3>
                <p className="mt-2 text-sm leading-6 text-ink/55">{feature.text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Calculator */}
        <section className="border-y border-ink/10 bg-[#EFEADD]">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-ink/40">Faça as contas</p>
              <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.035em] sm:text-5xl">
                Quanto custa errar o tamanho?
              </h2>
              <p className="mt-4 max-w-md text-base leading-7 text-ink/55">
                Ajuste os números da sua loja e veja uma estimativa conservadora do
                que deixa de ser perdido quando a cliente acerta o tamanho na
                primeira compra.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-ink/55">
                <li className="flex items-center gap-2">
                  <Icon name="check" className="h-4 w-4 text-[#4C9A2A]" strokeWidth={2.5} />
                  Sem planilha: a conta é automática
                </li>
                <li className="flex items-center gap-2">
                  <Icon name="check" className="h-4 w-4 text-[#4C9A2A]" strokeWidth={2.5} />
                  Use os números reais do seu painel
                </li>
              </ul>
            </div>
            <SavingsCalculator />
          </div>
        </section>

        {/* Pricing */}
        <section id="planos" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-ink/40">Planos</p>
            <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.035em] sm:text-5xl">
              Um plano para cada fase da loja.
            </h2>
            <p className="mt-4 text-base leading-7 text-ink/55">
              Assinatura mensal no cartão ou Pix avulso de 30 dias, sem taxa de
              instalação e sem fidelidade.
              Cancele quando quiser.
            </p>
          </div>

          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {PLAN_LIST.map((plan) => (
              <PlanCard key={plan.id} plan={plan} />
            ))}
          </div>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 rounded-[20px] border border-ink/10 bg-white/60 p-4 text-center text-xs text-ink/45 sm:flex-row sm:gap-6">
            <span className="flex items-center gap-1.5">
              <Icon name="shield" className="h-4 w-4" />
              7 dias de garantia
            </span>
            <span className="flex items-center gap-1.5">
              <Icon name="card" className="h-4 w-4" />
              Pagamento via Mercado Pago
            </span>
            <span className="flex items-center gap-1.5">
              <Icon name="lock" className="h-4 w-4" />
              Ambiente seguro
            </span>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="border-t border-ink/10 bg-[#EFEADD]">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[0.7fr_1.3fr]">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-ink/40">Dúvidas</p>
              <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.035em] sm:text-5xl">
                Perguntas frequentes.
              </h2>
              <p className="mt-4 max-w-sm text-base leading-7 text-ink/55">
                Não achou o que procurava? Mande a sua dúvida no formulário abaixo —
                respondemos em até 1 dia útil.
              </p>
              <a
                href="mailto:contato@usize.app"
                className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-ink underline decoration-ink/20 underline-offset-4 hover:decoration-ink"
              >
                <Icon name="mail" className="h-4 w-4" />
                contato@usize.app
              </a>
            </div>
            <Faq />
          </div>
        </section>

        {/* Contact */}
        <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
          <ContactForm />
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-7xl px-5 pb-16 sm:px-8 sm:pb-24">
          <div className="relative overflow-hidden rounded-[28px] bg-ink px-6 py-12 text-cream sm:px-12 sm:py-16">
            <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-lime/20 blur-3xl" aria-hidden="true" />
            <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime">Sua loja mais assertiva</p>
                <h2 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-[-0.035em] sm:text-5xl">
                  Comece a vender o tamanho certo hoje.
                </h2>
                <p className="mt-3 max-w-lg text-sm leading-7 text-cream/55 sm:text-base">
                  Assine em minutos, cadastre suas tabelas e conecte o provador ao
                  seu e-commerce. Se não fizer sentido em 7 dias, devolvemos.
                </p>
              </div>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <Link
                  href="/assinar?plano=pro"
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-lime px-7 py-3.5 text-sm font-bold text-ink transition-transform hover:-translate-y-0.5"
                >
                  Assinar agora
                  <Icon name="arrow-right" className="h-4 w-4" />
                </Link>
                <Link
                  href="/entrar"
                  className="inline-flex min-h-[52px] items-center justify-center rounded-full border border-cream/20 px-7 py-3.5 text-sm font-bold text-cream hover:bg-cream/5"
                >
                  Já sou cliente
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
