// GET /event/<id>, /e/<id> and /v/<id> (vercel.json routes them here as ?kind=&id=): the public
// event and venue pages, with per-event link-preview tags, rendered on the server so a crawler
// that runs no script still reads them. See src/lib/share.ts.
import { clientIp, eventMeta, lookup, unavailableMeta, venueMeta, type Kind, type ShareEvent, type ShareVenue } from "../src/lib/share.ts";
import { errorPage, eventPage, unavailablePage, venuePage } from "../src/lib/sharePage.ts";

/** An answer the API gave, cached as long as it caches it (s-maxage=60) and served stale while revalidating. */
const FOUND = "public, max-age=0, s-maxage=60, stale-while-revalidate=600";
/** Our side failed: a short cache, so a blip is not served for long. */
const FAILED = "public, max-age=0, s-maxage=10";

function html(body: string, cache: string, noindex: boolean): Response {
  return new Response(body, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": cache,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      ...(noindex ? { "X-Robots-Tag": "noindex" } : {}),
    },
  });
}

export async function handle(request: Request, env: NodeJS.ProcessEnv = process.env, fetcher: typeof fetch = fetch): Promise<Response> {
  const url = new URL(request.url);
  const kind: Kind = url.searchParams.get("kind") === "venue" ? "venue" : "event";
  const id = url.searchParams.get("id") ?? "";
  const origin = url.origin;
  try {
    const found = await lookup<ShareEvent | ShareVenue>(kind, id, env, clientIp(request.headers), fetcher);
    if (found.status === "available") {
      const meta = kind === "event" ? eventMeta(found.data as ShareEvent, origin) : venueMeta(found.data as ShareVenue, origin);
      const page = kind === "event" ? eventPage(found.data as ShareEvent, meta) : venuePage(found.data as ShareVenue, meta);
      return html(page, FOUND, meta.noindex);
    }
    const meta = unavailableMeta(kind, origin);
    // 200, not 404: WhatsApp and Facebook draw no preview for a 404, and the generic card is the point. noindex keeps it out of search.
    if (found.status === "unavailable") return html(unavailablePage(kind, meta), FOUND, true);
    return html(errorPage(kind, id, meta), FAILED, true);
  } catch (error) {
    console.error("share page failed", { kind, error: error instanceof Error ? error.message : String(error) });
    return html(errorPage(kind, id, unavailableMeta(kind, origin)), FAILED, true);
  }
}

export const GET = (request: Request) => handle(request);
