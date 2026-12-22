// The public event and venue pages and their link-preview cards (Flow 16), server side.
//
// api/share.ts and api/og.ts call this; it reads the admin's share API
// (GET <SHARE_API_ORIGIN>/api/public/share/{events,venues}/<id>) and keeps only what the
// page may say. The API already enforces the privacy rules (ROUND3 S1, ROUND4 R6); this file
// enforces them again on what comes back, so a server regression cannot put a venue on an
// unlisted event's card.
//
// No JSX and no "@/" imports: Node runs it as it is (node --test), and so does Vercel.

const PRODUCTION_SITE = "https://www.blendn.app";
/**
 * SITE_URL is unset in production. A staging build sets it to its own origin (Vercel's Preview
 * scope), and is then never indexed, names only itself and shows STAGING_BANNER.
 */
const siteOf = (raw: string | undefined) => raw?.trim().replace(/\/+$/, "") || PRODUCTION_SITE;
export const SITE = siteOf(process.env.SITE_URL);
/** False on staging (SITE_URL set). Takes the environment so a test can ask for either site. */
export const isProductionSite = (env: Record<string, string | undefined>) => siteOf(env.SITE_URL) === PRODUCTION_SITE;
export const IS_PRODUCTION_SITE = isProductionSite(process.env);
export const STAGING_BANNER = "STAGING BUILD — event, venue and crew pages show staging data, not production.";

/**
 * Fails a build that would mix the two: a build that claims www.blendn.app must not read the
 * staging API, and a production deploy must not claim another site (it would noindex www).
 */
export function assertSite(env: Record<string, string | undefined>): void {
  const site = siteOf(env.SITE_URL);
  if (site === PRODUCTION_SITE && /staging/i.test(env.SHARE_API_ORIGIN ?? ""))
    throw new Error("SHARE_API_ORIGIN is the staging API but SITE_URL is www.blendn.app: set SITE_URL to the staging origin");
  if (env.VERCEL_ENV === "production" && site !== PRODUCTION_SITE)
    throw new Error("SITE_URL is set on a production deploy: unset it in Vercel’s Production scope");
}

/** An id as it may appear in a path: the app's SEGMENT (lib/shareLinks.ts in the client). */
const SEGMENT = /^[A-Za-z0-9_-]{1,64}$/;
export const isSegment = (id: unknown): id is string => typeof id === "string" && SEGMENT.test(id);

export type Kind = "event" | "venue";

export type Upcoming = { id: string; title: string; startsAt: string; timezone: string };

export type ShareEvent = {
  id: string;
  title: string;
  /** Null for an unlisted event. */
  description: string | null;
  startsAt: string;
  timezone: string;
  state: "upcoming" | "cancelled" | "ended";
  /** False for an unlisted event: noindex, and the area only. */
  indexable: boolean;
  minAge: number | null;
  /** The venue the event is confirmed at; never for an unlisted event. */
  venue: { id: string; name: string } | null;
  address: string | null;
  area: string | null;
  coverUrl: string | null;
  venueUpcoming: Upcoming[];
};

export type ShareVenue = {
  id: string;
  name: string;
  typeLabel: string | null;
  area: string | null;
  address: string | null;
  city: string | null;
  indexable: boolean;
  upcoming: Upcoming[];
};

/** "available" is the page; "unavailable" is the one page for every reason; "error" is our side failing. */
export type Lookup<T> = { status: "available"; data: T } | { status: "unavailable" } | { status: "error" };

// ── Reading the API ─────────────────────────────────────

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const validDate = (v: unknown): v is string => typeof v === "string" && !Number.isNaN(Date.parse(v));

function upcomingOf(list: unknown): Upcoming[] {
  if (!Array.isArray(list)) return [];
  return list.flatMap((e) =>
    e && isSegment(e.id) && str(e.title) && validDate(e.startsAt)
      ? [{ id: e.id, title: str(e.title)!, startsAt: e.startsAt, timezone: str(e.timezone) ?? "UTC" }]
      : [],
  );
}

/**
 * The event as the page may show it, or null when the body is not an event. Unlisted (`indexable`
 * false) keeps the area and nothing finer, whatever the body carried: no venue, address,
 * description, cover or other events at the venue (ROUND4 R6).
 */
export function parseEvent(body: unknown, id: string): ShareEvent | null {
  const e = (body as { available?: unknown; event?: Record<string, unknown> })?.event;
  if ((body as { available?: unknown })?.available !== true || !e || e.id !== id) return null;
  const title = str(e.title);
  if (!title || !validDate(e.startsAt)) return null;
  const place = (e.place ?? {}) as Record<string, unknown>;
  const v = place.venue as { id?: unknown; name?: unknown } | null | undefined;
  const unlisted = e.indexable !== true;
  const state = e.state === "cancelled" || e.state === "ended" ? e.state : "upcoming";
  return {
    id,
    title,
    description: unlisted ? null : str(e.description),
    startsAt: e.startsAt,
    timezone: str(e.timezone) ?? "UTC",
    state,
    indexable: !unlisted,
    minAge: typeof e.minAge === "number" && Number.isInteger(e.minAge) ? e.minAge : null,
    venue: !unlisted && v && isSegment(v.id) && str(v.name) ? { id: v.id, name: str(v.name)! } : null,
    address: unlisted ? null : str(place.address),
    area: str(place.area),
    coverUrl: unlisted ? null : str(e.coverUrl),
    venueUpcoming: unlisted ? [] : upcomingOf(e.venueUpcoming),
  };
}

export function parseVenue(body: unknown, id: string): ShareVenue | null {
  const v = (body as { available?: unknown; venue?: Record<string, unknown> })?.venue;
  if ((body as { available?: unknown })?.available !== true || !v || v.id !== id) return null;
  const name = str(v.name);
  if (!name) return null;
  return {
    id,
    name,
    typeLabel: str(v.typeLabel),
    area: str(v.area),
    address: str(v.address),
    city: str(v.city),
    indexable: v.indexable === true,
    upcoming: upcomingOf(v.upcoming),
  };
}

/** SHARE_API_ORIGIN as an origin, or null: https, or http on localhost for a local run. */
export function apiOrigin(raw: string | undefined): string | null {
  try {
    const url = new URL(raw ?? "");
    const local = url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
    return url.protocol === "https:" || local ? url.origin : null;
  } catch {
    return null;
  }
}

/** The visitor's address as Vercel reports it, for the API's per-visitor rate limit. */
export function clientIp(headers: Headers): string | null {
  return str(headers.get("x-real-ip")) ?? str(headers.get("x-forwarded-for")?.split(",")[0]);
}

export const API_TIMEOUT_MS = 4000;

/**
 * The proxy headers go only with the secret: without it the API limits Vercel's egress address,
 * and a forwarded client would be ignored anyway.
 */
export function proxyHeaders(env: Record<string, string | undefined>, visitor: string | null): Record<string, string> {
  const headers: Record<string, string> = { accept: "application/json" };
  const secret = env.SHARE_PROXY_SECRET?.trim();
  if (secret) {
    headers["x-share-proxy"] = secret;
    if (visitor) headers["x-share-client"] = visitor;
  }
  return headers;
}

/** GET the share API for one id. */
export async function lookup<T>(
  kind: Kind,
  id: string,
  env: Record<string, string | undefined>,
  visitor: string | null,
  fetcher: typeof fetch = fetch,
): Promise<Lookup<T>> {
  if (!isSegment(id)) return { status: "unavailable" };
  const origin = apiOrigin(env.SHARE_API_ORIGIN);
  if (!origin) return { status: "error" };
  try {
    const res = await fetcher(`${origin}/api/public/share/${kind}s/${encodeURIComponent(id)}`, {
      headers: proxyHeaders(env, visitor),
      redirect: "error",
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    if (res.status === 404) return { status: "unavailable" };
    if (!res.ok) return { status: "error" };
    const body = await res.json();
    const data = kind === "event" ? parseEvent(body, id) : parseVenue(body, id);
    return data ? { status: "available", data: data as T } : { status: "unavailable" };
  } catch {
    return { status: "error" };
  }
}

// ── Dates, in the event's own zone ──────────────────────

const zoneOrUtc = (zone: string): string => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return zone;
  } catch {
    return "UTC";
  }
};

/** "IST", "EDT"; a zone with no short name in either locale is its GMT offset. */
function zoneName(d: Date, zone: string): string {
  const name = (locale: string) =>
    new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: "short" }).formatToParts(d).find((p) => p.type === "timeZoneName")?.value ?? "";
  const us = name("en-US");
  return us.startsWith("GMT") ? name("en-IN") || us : us;
}

export type DateParts = {
  /** The card's stack: "SAT", "04", "OCT", "9:00 PM". */
  stack: { day: string; num: string; month: string; time: string };
  /** "SAT 04 OCT · 9:00 PM" (the card and the page's mono line). */
  line: string;
  /** "Sat 4 Oct, 9 PM" (the preview's description). */
  text: string;
  /** "IST". */
  zone: string;
};

export function dateParts(iso: string, timezone: string): DateParts {
  const d = new Date(iso);
  const zone = zoneOrUtc(timezone);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: zone, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  const hour = parts.hour;
  const minute = parts.minute;
  const ampm = (parts.dayPeriod ?? "").toUpperCase();
  const day = parts.weekday.slice(0, 3);
  const month = parts.month.slice(0, 3);
  const time = `${hour}:${minute} ${ampm}`;
  const stack = { day: day.toUpperCase(), num: parts.day.padStart(2, "0"), month: month.toUpperCase(), time };
  return {
    stack,
    line: `${stack.day} ${stack.num} ${stack.month} · ${time}`,
    text: `${day} ${Number(parts.day)} ${month}, ${minute === "00" ? hour : `${hour}:${minute}`} ${ampm}`,
    zone: zoneName(d, zone),
  };
}

/** "18+", or the event's own higher floor. Blend'n is 18+ only. */
export const ageLabel = (minAge: number | null) => `${Math.max(18, minAge ?? 18)}+`;

/** The place line: the venue and the area, or the area alone for an unlisted event (R6). */
export const placeLine = (e: Pick<ShareEvent, "venue" | "area" | "indexable">, separator = " · ") =>
  (e.indexable ? [e.venue?.name, e.area] : [e.area]).filter(Boolean).join(separator);

// ── The <head> ──────────────────────────────────────────

export const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** A JSON-LD <script>: "<" escaped, so no value can close the tag or open a comment. */
export const jsonLd = (data: object) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;

export type Meta = {
  title: string;
  ogTitle: string;
  description: string;
  image: string;
  imageAlt: string;
  /** canonical and og:url; none for a page a link holder reaches (unlisted, unavailable). */
  url: string | null;
  noindex: boolean;
};

const DESCRIPTION_MAX = 200;
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** The generic card for a link that names nothing we can show. */
export function unavailableMeta(kind: Kind, origin: string): Meta {
  return kind === "event"
    ? {
        title: "An event on Blend’n",
        ogTitle: "An event on Blend’n",
        description: "Open the link in the Blend’n app to see what’s on, when and where.",
        image: `${origin}/og/og-event-link.png`,
        imageAlt: "Blend’n",
        url: null,
        noindex: true,
      }
    : {
        title: "A place on Blend’n",
        ogTitle: "A place on Blend’n",
        description: "Meet who’s there on the night. Open the link in the Blend’n app.",
        image: `${origin}/og/og-default.png`,
        imageAlt: "Blend’n",
        url: null,
        noindex: true,
      };
}

export function eventMeta(e: ShareEvent, origin: string): Meta {
  const when = dateParts(e.startsAt, e.timezone).text;
  const lead = e.state === "cancelled" ? "Cancelled · " : e.state === "ended" ? "Ended · " : "";
  const summary = `${lead}${[when, placeLine(e, ", ")].filter(Boolean).join(" · ")}`;
  return {
    title: `${e.title} · Blend’n`,
    ogTitle: e.title,
    description: clip(summary, DESCRIPTION_MAX),
    image: `${origin}/api/og/event/${e.id}`,
    imageAlt: `${e.title}, ${when}`,
    url: e.indexable ? `${SITE}/e/${e.id}` : null,
    noindex: !e.indexable || !IS_PRODUCTION_SITE,
  };
}

export function venueMeta(v: ShareVenue, origin: string): Meta {
  const sub = [v.typeLabel, v.area ?? v.city].filter(Boolean).join(" · ");
  return {
    title: `${v.name} · Blend’n`,
    ogTitle: v.name,
    description: clip(sub ? `${sub}. Meet who’s there on the night.` : "Meet who’s there on the night.", DESCRIPTION_MAX),
    image: `${origin}/api/og/venue/${v.id}`,
    imageAlt: v.name,
    url: v.indexable ? `${SITE}/v/${v.id}` : null,
    noindex: !v.indexable || !IS_PRODUCTION_SITE,
  };
}

export function headTags(m: Meta): string {
  const a = escapeHtml;
  return [
    `<title>${a(m.title)}</title>`,
    `<meta name="description" content="${a(m.description)}">`,
    `<meta name="robots" content="${m.noindex ? "noindex, nofollow" : "index, follow"}">`,
    m.url ? `<link rel="canonical" href="${a(m.url)}">` : "",
    `<meta property="og:site_name" content="Blend’n">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${a(m.ogTitle)}">`,
    `<meta property="og:description" content="${a(m.description)}">`,
    m.url ? `<meta property="og:url" content="${a(m.url)}">` : "",
    `<meta property="og:image" content="${a(m.image)}">`,
    `<meta property="og:image:type" content="image/png">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${a(m.imageAlt)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${a(m.ogTitle)}">`,
    `<meta name="twitter:description" content="${a(m.description)}">`,
    `<meta name="twitter:image" content="${a(m.image)}">`,
  ]
    .filter(Boolean)
    .join("\n");
}

// ── Covers: fetched by us, from the bucket only ─────────

/** COVER_HOSTS: comma-separated hostnames. Unset is none: every card is the typographic one. */
export const coverHosts = (raw: string | undefined): string[] =>
  (raw ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);

/**
 * A cover we may fetch, or null: https on an allowed host, no credentials or port, under
 * /events/, no encoded separators. The API applies the same test (publicCoverUrl); this is the
 * SSRF guard on our side, so a regression there cannot point our fetch at anything else.
 */
export function allowedCover(raw: string | null, hosts: string[]): string | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  if (!hosts.includes(url.hostname.toLowerCase())) return null;
  if (/%2f|%5c/i.test(url.pathname) || !url.pathname.startsWith("/events/") || url.pathname === "/events/") return null;
  return `${url.origin}${url.pathname}`;
}
