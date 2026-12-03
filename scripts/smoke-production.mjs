#!/usr/bin/env node

const base = (process.env.PROD_URL || "https://usize.vercel.app").replace(/\/+$/, "");
const strict = process.argv.includes("--strict");
const routes = [
  { path: "/", expected: [200] },
  { path: "/assinar", expected: [200] },
  { path: "/termos", expected: [200] },
  { path: "/politica-de-privacidade", expected: [200] },
  { path: "/api/tenant/me", expected: [401] },
  { path: "/painel", expected: [307, 302] },
];

let failed = false;

async function request(path) {
  const response = await fetch(`${base}${path}`, {
    cache: "no-store",
    headers: { "Cache-Control": "no-cache" },
    redirect: "manual",
  });
  return response;
}

const healthResponse = await request("/api/health");
const health = await healthResponse.json().catch(() => null);
console.log(`health ${healthResponse.status}`, JSON.stringify(health));

if (strict && (!health || health.ok !== true)) {
  failed = true;
}

for (const route of routes) {
  const response = await request(route.path);
  const ok = route.expected.includes(response.status);
  console.log(`${ok ? "ok  " : "fail"} ${route.path} ${response.status}`);
  if (!ok) failed = true;
}

if (strict && health?.checks) {
  for (const [name, value] of Object.entries(health.checks)) {
    console.log(`${value ? "ok  " : "fail"} env ${name}`);
  }
}

console.log(failed ? "SMOKE_FAILED" : "SMOKE_OK");
process.exit(failed ? 1 : 0);
