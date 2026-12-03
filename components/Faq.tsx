import { Icon } from "./Icons";

const FAQ = [
  {
    question: "Preciso instalar algo na minha loja?",
    answer:
      "Não. Você recebe uma URL e uma chave de API para o seu e-commerce consumir as tabelas. Se a sua loja usa Shopify, Nuvemshop, WooCommerce ou Tray, nossa equipe ajuda a colocar o botão no tema.",
  },
  {
    question: "Como funciona o pagamento e o cancelamento?",
    answer:
      "A assinatura é mensal, no cartão, processada pelo Mercado Pago. Não tem fidelidade: você cancela pelo painel quando quiser e mantém o acesso até o fim do período já pago.",
  },
  {
    question: "Já tenho minhas tabelas em uma planilha. Vou ter trabalho?",
    answer:
      "Não. Dá para colar o CSV direto no editor ou digitar as medidas uma vez. Depois, é só revisar quando lançar uma modelagem nova.",
  },
  {
    question: "O cliente final precisa baixar aplicativo?",
    answer:
      "Não. O provador abre no navegador, dentro da página do produto. O cliente informa as medidas ou usa a fita métrica em PDF e recebe o tamanho recomendado na hora.",
  },
  {
    question: "E a LGPD? Como ficam os dados dos clientes?",
    answer:
      "A loja é a controladora dos dados dos clientes e o uSize atua como operador. O formulário do provador coleta apenas o necessário para a recomendação, com consentimento e link para a política de privacidade.",
  },
  {
    question: "As minhas tabelas de medidas ficam públicas?",
    answer:
      "Elas ficam disponíveis apenas para quem tem a chave da sua loja. Trate a chave como uma senha e faça a chamada no servidor da sua loja — nunca no navegador do cliente final.",
  },
  {
    question: "Posso trocar de plano depois?",
    answer:
      "Sim. Fale com a gente pelo e-mail contato@usize.app e ajustamos o plano e o valor da sua assinatura. O limite de tabelas e visitas muda na hora.",
  },
  {
    question: "Existe garantia?",
    answer:
      "Sim: 7 dias de garantia incondicional. Se não fizer sentido para a sua loja, devolvemos o valor da primeira mensalidade.",
  },
];

export function Faq() {
  return (
    <div className="divide-y divide-ink/10 rounded-[24px] border border-ink/10 bg-white px-5 shadow-card sm:px-7">
      {FAQ.map((item) => (
        <details key={item.question} className="group py-1">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-left">
            <span className="text-sm font-semibold text-ink sm:text-base">{item.question}</span>
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-ink/12 text-ink/40 transition group-open:rotate-180 group-open:bg-ink group-open:text-cream">
              <Icon name="chevron-down" className="h-4 w-4" />
            </span>
          </summary>
          <p className="-mt-1 pb-5 pr-10 text-sm leading-6 text-ink/55">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}
