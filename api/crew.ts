// GET /c/<token> (vercel.json routes it here as ?token=): a crew invite opened in a browser. The preview
// spends nothing: only joining in the app uses the link. See src/lib/crewLink.ts.
import { crewMeta, isCrewToken, lookupCrew } from "../src/lib/crewLink.ts";
import { crewPage, deadCrewPage, unknownCrewPage } from "../src/lib/crewPage.ts";
import { storeLinks } from "../src/lib/sharePage.ts";
import { clientIp, SITE } from "../src/lib/share.ts";

const html = (body: string) =>
  new Response(body, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      // The link is one person's and works once: no copy of its page outlives it.
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex",
    },
  });

export async function handle(request: Request, env: NodeJS.ProcessEnv = process.env, fetcher: typeof fetch = fetch): Promise<Response> {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const meta = crewMeta(SITE);
  const links = storeLinks(request.headers.get("user-agent"), env);
  // 200 for a dead link too: WhatsApp and Facebook draw no preview for a 404. noindex keeps it out of search.
  if (!isCrewToken(token)) return html(deadCrewPage(meta, links));
  const found = await lookupCrew(token, env, clientIp(request.headers), fetcher);
  if (found.status === "available") return html(crewPage(found.data, token, meta, links));
  if (found.status === "unavailable") return html(deadCrewPage(meta, links));
  return html(unknownCrewPage(token, meta, links));
}

export const GET = (request: Request) => handle(request);
