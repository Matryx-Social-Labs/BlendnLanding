// What the /c/<token> page knows about a crew link, server side: the app's public preview
// (GET <SHARE_API_ORIGIN>/api/mobile/crews/links/<token>/preview), read by api/crew.ts because the
// API allows no browser origin but its own.
//
// No JSX and no "@/" imports: Node runs it as it is (node --test), and so does Vercel.

import { API_TIMEOUT_MS, apiOrigin, proxyHeaders, type Lookup, type Meta } from "./share.ts";

/** A token as the app mints it (admin lib/friends.ts, INVITE_TOKEN). */
export const isCrewToken = (token: unknown): token is string => typeof token === "string" && /^[A-Za-z0-9_-]{22}$/.test(token);

/** Never the sharer's photo: this page is public, and a forwarded link is a stranger's. */
export type CrewInvite = { name: string; emblemSeed: string; size: number; invitedBy: string };

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

/** The crew as the page may show it, or null when the body is not one. */
export function parseCrew(body: unknown): CrewInvite | null {
  const { success, data } = (body ?? {}) as { success?: unknown; data?: Record<string, unknown> };
  if (success !== true || !data) return null;
  const name = str(data.name);
  const invitedBy = str((data.invitedBy as { name?: unknown } | null | undefined)?.name);
  const { emblemSeed, size } = data;
  if (!name || !invitedBy) return null;
  if (typeof emblemSeed !== "string" || !/^[0-9a-f]{16}$/.test(emblemSeed)) return null;
  if (typeof size !== "number" || !Number.isInteger(size) || size < 1) return null;
  return { name, emblemSeed, size, invitedBy };
}

/**
 * "unavailable" is the API's own word for a dead link, and only that: a 404 without it is an API that
 * has no such route yet, and calling a good link dead would lose the invite.
 */
export async function lookupCrew(
  token: string,
  env: Record<string, string | undefined>,
  visitor: string | null,
  fetcher: typeof fetch = fetch,
): Promise<Lookup<CrewInvite>> {
  if (!isCrewToken(token)) return { status: "unavailable" };
  const origin = apiOrigin(env.SHARE_API_ORIGIN);
  if (!origin) return { status: "error" };
  try {
    const res = await fetcher(`${origin}/api/mobile/crews/links/${token}/preview`, {
      headers: proxyHeaders(env, visitor),
      redirect: "error",
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    const body = await res.json();
    if (res.status === 404 && body?.reasonCode === "INVITE_UNAVAILABLE") return { status: "unavailable" };
    const data = res.ok ? parseCrew(body) : null;
    return data ? { status: "available", data } : { status: "error" };
  } catch {
    return { status: "error" };
  }
}

/** One preview for every link: a chat keeps it long after the link is dead, and shows it to everybody in it. */
export const crewMeta = (origin: string): Meta => ({
  title: "You’ve been asked into a crew · Blend’n",
  ogTitle: "You’ve been asked into a crew on Blend’n",
  description: "Open the link in the Blend’n app to see the crew and who asked you.",
  image: `${origin}/og/og-default.png`,
  imageAlt: "Blend’n",
  url: null,
  noindex: true,
});
