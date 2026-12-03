import "@/styles/globals.css";
import type { AppProps } from "next/app";
import { display, inter } from "@/lib/fonts";

export default function App({ Component, pageProps }: AppProps) {
  return (
    <div className={`${inter.variable} ${display.variable} font-sans`}>
      <Component {...pageProps} />
    </div>
  );
}
