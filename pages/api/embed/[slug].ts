import type { NextApiRequest, NextApiResponse } from "next";
import { getRequestBaseUrl } from "@/lib/auth";
import { buildEmbedScript } from "@/lib/embed";
import { findAccountBySlug } from "@/lib/repo";
import { isValidSlug } from "@/lib/slug";

function appUrl(): string {
  return (
    process.env.USIZE_APP_URL ||
    process.env.NEXT_PUBLIC_USIZE_APP_URL ||
    "https://the-size-picker.vercel.app"
  ).replace(/\/+$/, "");
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).send("Method not allowed");
  }

  const slug = typeof req.query.slug === "string" ? req.query.slug : "";
  if (!isValidSlug(slug)) return res.status(404).send("Not found");

  const account = await findAccountBySlug(slug);
  if (!account) return res.status(404).send("Not found");

  const script = buildEmbedScript({
    slug,
    baseUrl: getRequestBaseUrl(req),
    appUrl: appUrl(),
  });

  res.setHeader("Content-Type", "application/javascript; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "public, max-age=300, s-maxage=300, stale-while-revalidate=600");
  return res.status(200).send(script);
}
