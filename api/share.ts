// GET /event/<id>, /e/<id> and /v/<id> (vercel.json routes them here as ?kind=&id=): the public
// event and venue pages, with per-event link-preview tags, rendered on the server so a crawler
// that runs no script still reads them. See src/lib/share.ts.
import { clientIp, eventMeta, isProductionSite, lookup, unavailableMeta, venueMeta, type Kind, type ShareEvent, type ShareVenue } from "../src/lib/share.ts";
import { errorPage, eventPage, sourceOf, storeLinks, unavailablePage, venuePage } from "../src/lib/sharePage.ts";

/** An answer the API gave, cached as long as it caches it (s-maxage=60) and served stale while revalidating. */
const FOUND = "public, max-age=0, s-maxage=60, stale-while-revalidate=600";
/** Our side failed: a short cache, so a blip is not served for long. */
const FAILED = "public, max-age=0, s-maxage=10";
/** Off production the download links follow the user agent (D-054): no shared cache may hand one platform's page to another. */
const PER_VISITOR = "private, no-store";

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
  // ?s= (the door QR, a host's link) rides on to the app and a Play install. The page is cached per URL, query included.
  const links = storeLinks(request.headers.get("user-agent"), env, { kind, id, source: sourceOf(url.searchParams.get("s")) });
  const page = (body: string, cache: string, noindex: boolean) => html(body, isProductionSite(env) ? cache : PER_VISITOR, noindex);
  try {
    const found = await lookup<ShareEvent | ShareVenue>(kind, id, env, clientIp(request.headers), fetcher);
    if (found.status === "available") {
      const meta = kind === "event" ? eventMeta(found.data as ShareEvent, origin) : venueMeta(found.data as ShareVenue, origin);
      const body = kind === "event" ? eventPage(found.data as ShareEvent, meta, links) : venuePage(found.data as ShareVenue, meta, links);
      return page(body, FOUND, meta.noindex);
    }
    const meta = unavailableMeta(kind, origin);
    // 200, not 404: WhatsApp and Facebook draw no preview for a 404, and the generic card is the point. noindex keeps it out of search.
    if (found.status === "unavailable") return page(unavailablePage(kind, meta, links), FOUND, true);
    return page(errorPage(kind, id, meta, links), FAILED, true);
  } catch (error) {
    console.error("share page failed", { kind, error: error instanceof Error ? error.message : String(error) });
    return page(errorPage(kind, id, unavailableMeta(kind, origin), links), FAILED, true);
  }
}

export const GET = (request: Request) => handle(request);
