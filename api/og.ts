// GET /api/og/event/<id> and /api/og/venue/<id> (vercel.json routes them here as ?kind=&id=):
// the 1200x630 link-preview card (Flow 16 · 16.2). Any failure redirects to the static card, so
// a preview always has an image. See src/lib/shareCard.ts.
import { ImageResponse } from "@vercel/og";
import { allowedCover, clientIp, coverHosts, lookup, type Kind, type ShareEvent, type ShareVenue } from "../src/lib/share.ts";
import { cardFonts, eventCard, fetchCover, OG_H, OG_W, venueCard } from "../src/lib/shareCard.ts";

const RENDERED = "public, max-age=600, s-maxage=600, stale-while-revalidate=86400";
const FALLBACK = "public, max-age=60, s-maxage=60";
const STATIC = { event: "/og/og-event-link.png", venue: "/og/og-default.png" } as const;

const fallback = (origin: string, kind: Kind) =>
  new Response(null, { status: 302, headers: { Location: `${origin}${STATIC[kind]}`, "Cache-Control": FALLBACK } });

let markSvg: string | null = null;
async function officialMark(origin: string, fetcher: typeof fetch): Promise<string> {
  if (markSvg) return markSvg;
  const res = await fetcher(`${origin}/brand/blendn-mark.svg`, { signal: AbortSignal.timeout(4000) });
  const svg = await res.text();
  if (!res.ok || !svg.includes("<svg")) throw new Error(`mark: ${res.status}`);
  return (markSvg = svg);
}

export async function handle(request: Request, env: NodeJS.ProcessEnv = process.env, fetcher: typeof fetch = fetch): Promise<Response> {
  const url = new URL(request.url);
  const kind: Kind = url.searchParams.get("kind") === "venue" ? "venue" : "event";
  const id = url.searchParams.get("id") ?? "";
  try {
    const found = await lookup<ShareEvent | ShareVenue>(kind, id, env, clientIp(request.headers), fetcher);
    if (found.status !== "available") return fallback(url.origin, kind);
    const mark = await officialMark(url.origin, fetcher);
    const fonts = await cardFonts();
    const element =
      kind === "event"
        ? eventCard(found.data as ShareEvent, {
            markSvg: mark,
            cover: await fetchCover(allowedCover((found.data as ShareEvent).coverUrl, coverHosts(env.COVER_HOSTS)), fetcher),
          })
        : venueCard(found.data as ShareVenue, { markSvg: mark });
    // Rendered in full before answering: a failure mid-stream could not fall back any more.
    const png = await new ImageResponse(element as never, { width: OG_W, height: OG_H, fonts }).arrayBuffer();
    return new Response(png, { headers: { "Content-Type": "image/png", "Cache-Control": RENDERED, "X-Content-Type-Options": "nosniff" } });
  } catch (error) {
    console.error("og card failed", { kind, error: error instanceof Error ? error.message : String(error) });
    return fallback(url.origin, kind);
  }
}

export const GET = (request: Request) => handle(request);
