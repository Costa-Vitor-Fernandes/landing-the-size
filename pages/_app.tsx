import "@fontsource-variable/inter";
import "@fontsource-variable/overpass";
import "@/styles/globals.css";
import type { AppProps } from "next/app";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

const isProduction = process.env.NODE_ENV === "production";

export default function App({ Component, pageProps }: AppProps) {
  return (
    <div className="font-sans">
      <Component {...pageProps} />
      {isProduction && (
        <>
          <Analytics />
          <SpeedInsights />
        </>
      )}
    </div>
  );
}
