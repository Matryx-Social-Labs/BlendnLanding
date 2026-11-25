// GET /api/health: which site is this, and which API do its event, venue and crew pages read?
// A staging build and production look identical from outside; this says which one you are on.
// It names the API's host and never the proxy secret, so it is safe to leave public: production
// reading api.blendn.app is no secret. Copied from organizers.blendn.app's api/health.ts.
import { apiOrigin, SITE } from "../src/lib/share.ts";

export function handle(env: Record<string, string | undefined> = process.env): Response {
  const origin = apiOrigin(env.SHARE_API_ORIGIN);
  const host = origin ? new URL(origin).host : null;
  return Response.json(
    {
      status: "ok",
      // Vercel sets this: production | preview | development.
      environment: env.VERCEL_ENV || "development",
      site: SITE,
      shareApi: { host, reads: host ? (/staging/i.test(host) ? "staging" : "production") : null, proxySecret: Boolean(env.SHARE_PROXY_SECRET?.trim()) },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export const GET = () => handle();
