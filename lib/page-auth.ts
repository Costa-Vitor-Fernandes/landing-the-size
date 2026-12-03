import type { GetServerSidePropsContext } from "next";
import { SESSION_COOKIE, verifySessionToken } from "./auth";
import { findAccountById, type Account } from "./repo";

export async function getPageAccount(
  context: GetServerSidePropsContext
): Promise<Account | null> {
  const token = context.req.cookies[SESSION_COOKIE];
  if (!token) return null;
  const accountId = await verifySessionToken(token);
  if (!accountId) return null;
  return findAccountById(accountId);
}

export function loginRedirect(context: GetServerSidePropsContext) {
  const next = context.resolvedUrl || "/painel";
  return {
    redirect: {
      destination: `/entrar?next=${encodeURIComponent(next)}`,
      permanent: false,
    },
  } as const;
}
