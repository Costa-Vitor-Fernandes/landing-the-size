import Link from "next/link";
import { Brand } from "./Brand";

export function SiteFooter() {
  return (
    <footer className="border-t border-ink/10 bg-cream">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Brand />
          <p className="mt-4 max-w-xs text-sm leading-6 text-ink/55">
            Provador virtual para lojas de moda. O tamanho certo na primeira compra,
            com as medidas que a sua loja já usa.
          </p>
          <p className="mt-5 text-xs text-ink/40">
            Feito para e-commerce de moda no Brasil.
          </p>
        </div>

        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-ink/45">Produto</h2>
          <ul className="mt-4 space-y-3 text-sm text-ink/65">
            <li><Link className="hover:text-ink" href="/#como-funciona">Como funciona</Link></li>
            <li><Link className="hover:text-ink" href="/#recursos">Recursos</Link></li>
            <li><Link className="hover:text-ink" href="/#planos">Planos e preços</Link></li>
            <li><Link className="hover:text-ink" href="/entrar">Entrar</Link></li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-ink/45">Suporte</h2>
          <ul className="mt-4 space-y-3 text-sm text-ink/65">
            <li><Link className="hover:text-ink" href="/#faq">Perguntas frequentes</Link></li>
            <li><Link className="hover:text-ink" href="/#contato">Fale com a gente</Link></li>
            <li>
              <a className="hover:text-ink" href="mailto:contato@usize.app">
                contato@usize.app
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-ink/45">Legal</h2>
          <ul className="mt-4 space-y-3 text-sm text-ink/65">
            <li><Link className="hover:text-ink" href="/termos">Termos de uso</Link></li>
            <li><Link className="hover:text-ink" href="/politica-de-privacidade">Privacidade</Link></li>
            <li><span className="text-ink/40">Pagamentos via Mercado Pago</span></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-ink/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-5 text-xs text-ink/40 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>&copy; {new Date().getFullYear()} uSize. Todos os direitos reservados.</p>
          <p>CNPJ e razão social disponíveis sob solicitação.</p>
        </div>
      </div>
    </footer>
  );
}
