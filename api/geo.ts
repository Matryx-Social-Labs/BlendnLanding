// GET /api/geo: the visitor's country, as Vercel's edge reads it from their IP, so /pricing can open on
// it. Only the two-letter code leaves: no IP, no city, nothing logged, and never cached anywhere.

export function handle(request: Request): Response {
  const raw = request.headers.get("x-vercel-ip-country")?.trim().toUpperCase() ?? "";
  const country = /^[A-Z]{2}$/.test(raw) ? raw : null;
  return Response.json({ country }, { headers: { "Cache-Control": "private, no-store" } });
}

export const GET = (request: Request) => handle(request);
