import { Html, Head, Main, NextScript } from "next/document";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://usize.vercel.app").replace(/\/+$/, "");
const title = "uSize — Provador virtual para e-commerce de moda";
const description =
  "O uSize recomenda o tamanho ideal para cada cliente usando as tabelas de medidas da sua loja. Menos trocas, menos devoluções e mais vendas no seu e-commerce.";

export default function Document() {
  return (
    <Html lang="pt-BR">
      <Head>
        <meta name="theme-color" content="#F6F3EA" />
        <meta name="description" content={description} />

        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:image" content={`${siteUrl}/usize1200x630.jpg`} />
        <meta property="og:image:secure_url" content={`${siteUrl}/usize1200x630.jpg`} />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:url" content={siteUrl} />
        <meta property="og:type" content="website" />
        <meta property="og:locale" content="pt_BR" />
        <meta property="og:site_name" content="uSize" />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        <meta name="twitter:image" content={`${siteUrl}/usize1200x630.jpg`} />

        <link rel="icon" href="/favicon.ico" type="image/x-icon" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
