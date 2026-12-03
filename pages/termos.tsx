import Head from "next/head";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://usize.vercel.app").replace(/\/+$/, "");

export default function TermosPage() {
  return (
    <div className="min-h-screen bg-cream">
      <Head>
        <title>Termos de Uso — uSize</title>
        <meta
          name="description"
          content="Termos de uso da assinatura uSize: planos, pagamento via Mercado Pago, cancelamento, uso aceitável e responsabilidades."
        />
        <link rel="canonical" href={`${SITE_URL}/termos`} />
      </Head>
      <SiteHeader variant="minimal" />

      <main className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-ink/40">Legal</p>
        <h1 className="mt-3 font-display text-4xl font-extrabold tracking-[-0.04em] sm:text-5xl">
          Termos de Uso
        </h1>
        <p className="mt-3 text-sm text-ink/45">Última atualização: dezembro de 2026</p>

        <div className="mt-10 space-y-8 text-sm leading-7 text-ink/65">
          <section>
            <h2 className="font-display text-xl font-bold text-ink">1. O serviço</h2>
            <p className="mt-2">
              O uSize é um provador virtual para lojas de moda. A partir das tabelas de
              medidas cadastradas pela loja, o serviço recomenda o tamanho ideal para o
              consumidor final. O acesso ao painel é feito por link enviado ao e-mail
              cadastrado, sem senha.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-ink">2. Planos e limites</h2>
            <p className="mt-2">
              Os planos Essencial, Pro e Escala têm preços, limites de tabelas e de
              visitas descritos na página de planos. Alterações de plano podem ser
              solicitadas pelo e-mail{" "}
              <a href="mailto:contato@usize.app" className="font-semibold underline">
                contato@usize.app
              </a>
              . O uso acima do limite contratado pode resultar em cobrança adicional ou
              suspensão até o ajuste.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-ink">3. Pagamento</h2>
            <p className="mt-2">
              A cobrança é mensal e recorrente, no cartão de crédito, processada pelo
              Mercado Pago. Não há taxa de instalação nem fidelidade. O uSize não
              armazena os dados do cartão; eles são tratados diretamente pelo Mercado
              Pago. A renovação ocorre automaticamente até que a assinatura seja
              cancelada.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-ink">4. Cancelamento e garantia</h2>
            <p className="mt-2">
              Você pode cancelar a assinatura a qualquer momento pelo painel, em
              “Assinatura”. O cancelamento interrompe as próximas cobranças e mantém o
              acesso até o fim do período já pago. Nos primeiros 7 dias após a primeira
              cobrança, você pode solicitar o reembolso integral pelo e-mail de suporte.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-ink">5. Uso aceitável</h2>
            <p className="mt-2">
              A loja é responsável pelas tabelas e pelos dados que cadastra, bem como
              pelo uso do provador em seu site. Não é permitido usar o serviço para
              conteúdo ilícito, revender o acesso sem autorização ou tentar contornar
              limites técnicos e de segurança.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-ink">6. Dados dos consumidores</h2>
            <p className="mt-2">
              A loja atua como controladora dos dados dos seus clientes; o uSize atua
              como operador, seguindo as instruções da loja e a LGPD. O tratamento é
              descrito na{" "}
              <Link href="/politica-de-privacidade" className="font-semibold underline">
                Política de Privacidade
              </Link>
              . A loja deve manter seu próprio aviso de privacidade e coletar o
              consentimento necessário no provador.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-ink">7. Disponibilidade</h2>
            <p className="mt-2">
              Trabalhamos para manter o serviço disponível, mas ele pode passar por
              manutenções programadas ou indisponibilidades de terceiros (Vercel,
              Turso, Mercado Pago, provedor de e-mail). Não há garantia de operação
              ininterrupta.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-ink">8. Limitação de responsabilidade</h2>
            <p className="mt-2">
              O uSize é uma ferramenta de apoio à decisão de compra e não garante
              resultados comerciais específicos, como redução de trocas ou aumento de
              vendas. A responsabilidade do uSize limita-se ao valor pago pela
              assinatura nos 12 meses anteriores ao evento.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-ink">9. Contato e foro</h2>
            <p className="mt-2">
              Dúvidas sobre estes termos:{" "}
              <a href="mailto:contato@usize.app" className="font-semibold underline">
                contato@usize.app
              </a>
              . Aplica-se a legislação brasileira, com foro na comarca da sede do uSize,
              ressalvados os direitos do consumidor.
            </p>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
