import Head from "next/head";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://usize.vercel.app").replace(/\/+$/, "");

export default function PoliticaDePrivacidade() {
  return (
    <div className="min-h-screen bg-cream">
      <Head>
        <title>Política de Privacidade — uSize</title>
        <meta
          name="description"
          content="Como o uSize trata dados de contato, assinatura, tabelas de medidas e dados dos clientes da loja, em conformidade com a LGPD."
        />
        <link rel="canonical" href={`${SITE_URL}/politica-de-privacidade`} />
      </Head>
      <SiteHeader variant="minimal" />

      <main className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-ink/40">Legal</p>
        <h1 className="mt-3 font-display text-4xl font-extrabold tracking-[-0.04em] sm:text-5xl">
          Política de Privacidade
        </h1>
        <p className="mt-3 text-sm text-ink/45">Última atualização: dezembro de 2026</p>

        <div className="mt-10 space-y-8 text-sm leading-7 text-ink/65">
          <section>
            <h2 className="font-display text-xl font-bold text-ink">1. Quem somos</h2>
            <p className="mt-2">
              O uSize é um provador virtual que ajuda lojas de moda a recomendar o
              tamanho ideal para seus clientes. Esta política se aplica ao site, ao
              painel do lojista e ao serviço de recomendação usado nos e-commerces.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-ink">2. Dados que tratamos</h2>
            <p className="mt-2">No site e no painel, tratamos:</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>Nome, e-mail, telefone e mensagem enviados no formulário de contato;</li>
              <li>E-mail, nome e URL da loja informados na assinatura;</li>
              <li>Status da assinatura e identificadores de cobrança do Mercado Pago;</li>
              <li>Tabelas de medidas e demais configurações cadastradas pela loja;</li>
              <li>Dados técnicos básicos de acesso, como endereço IP e data/hora, para segurança.</li>
            </ul>
            <p className="mt-3">
              No provador usado pelos clientes da loja, podem ser coletadas medidas
              corporais (busto, cintura, quadril), altura, peso e categoria da peça,
              apenas para gerar a recomendação de tamanho. A loja é a controladora
              desses dados; o uSize atua como operador.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-ink">3. Finalidades e bases legais</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>Responder contatos e solicitações de demonstração (consentimento);</li>
              <li>Criar a conta, processar a assinatura e enviar links de acesso (execução de contrato);</li>
              <li>Recomendar o tamanho ideal a partir das medidas informadas (consentimento);</li>
              <li>Prevenir fraude, garantir segurança e cumprir obrigações legais (legítimo interesse e obrigação legal);</li>
              <li>Melhorar o serviço de forma agregada e anônima (legítimo interesse).</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-ink">4. Pagamentos</h2>
            <p className="mt-2">
              As cobranças são processadas pelo Mercado Pago. O uSize não recebe nem
              armazena o número completo do cartão, o código de segurança ou a senha do
              Mercado Pago. Compartilhamos com o Mercado Pago apenas os dados necessários
              para criar e gerenciar a assinatura, como e-mail, valor e identificador da
              conta. O tratamento pelo Mercado Pago segue a política de privacidade dele.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-ink">5. Compartilhamento e subprocessadores</h2>
            <p className="mt-2">
              Não vendemos dados pessoais. Usamos fornecedores que atuam como operadores,
              apenas para viabilizar o serviço:
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li><strong>Vercel</strong> — hospedagem do site e das APIs;</li>
              <li><strong>Neon PostgreSQL (Vercel)</strong> — banco de dados de contas, assinaturas e tabelas;</li>
              <li><strong>Mercado Pago</strong> — processamento de pagamentos e assinaturas;</li>
              <li><strong>Resend</strong> — envio de e-mails transacionais (contato, acesso e cobrança).</li>
            </ul>
            <p className="mt-3">
              Alguns desses fornecedores podem processar dados fora do Brasil. Nesses
              casos, exigimos salvaguardas contratuais adequadas, conforme a LGPD.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-ink">6. Cookies e sessão</h2>
            <p className="mt-2">
              Usamos cookies estritamente necessários para manter você conectado ao
              painel e concluir o checkout. São cookies HttpOnly, com atributo Secure em
              produção. Não usamos cookies de publicidade nem rastreadores de terceiros
              para perfilamento no painel. Para entender o uso do site e o desempenho das páginas,
              usamos métricas agregadas e anônimas do Vercel Analytics e Speed Insights,
              que não usam cookies nem identificam visitantes individualmente.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-ink">7. Retenção e segurança</h2>
            <p className="mt-2">
              Mantemos os dados de conta e assinatura enquanto o contrato estiver ativo e
              pelos prazos legais aplicáveis. Links de acesso expiram em 20 minutos e só
              podem ser usados uma vez. As tabelas de medidas ficam disponíveis apenas
              com a chave da loja. Adotamos HTTPS, controle de acesso e minimização de
              dados, mas nenhum sistema é 100% imune a incidentes.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-ink">8. Seus direitos</h2>
            <p className="mt-2">
              Você pode solicitar confirmação de tratamento, acesso, correção,
              anonimização, bloqueio, eliminação, portabilidade e revogação do
              consentimento. Para dados de clientes da loja, o pedido deve ser feito
              primeiro à loja, que é a controladora; apoiaremos a loja no que for
              necessário.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-ink">9. Contato</h2>
            <p className="mt-2">
              Encarregado de dados / privacidade:{" "}
              <a href="mailto:contato@usize.app" className="font-semibold underline">
                contato@usize.app
              </a>
              . Você também pode consultar seus direitos junto à ANPD.
            </p>
          </section>

          <p className="rounded-2xl border border-ink/10 bg-white p-4 text-xs leading-5 text-ink/45">
            Ao assinar ou usar o provador, você declara ter lido esta política. Veja
            também os{" "}
            <Link href="/termos" className="font-semibold underline">
              Termos de Uso
            </Link>
            .
          </p>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
