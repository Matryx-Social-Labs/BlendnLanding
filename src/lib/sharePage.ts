// The public event and venue pages (Flow 16 · 16.4–16.5), as one server-rendered HTML string.
// Dark, mobile-first, read-only: no script that runs (one onload attribute swaps the fonts in; a public event carries its
// JSON-LD), no cookies, no pixels, no live data, no counts and nobody's name. The page offers the same download links as the rest of the site
// (src/lib/downloads.ts: a store once listed, else the beta, and which stores are still to come), then "Open it" for app holders. Off production the beta
// path follows the visitor's platform (D-054), so every page function takes the links the handler built for the request.
//
// Every value from the API goes through escapeHtml; ids are SEGMENT-checked before they are put
// in a link. No JSX and no "@/" imports, so Node and Vercel run it as it is.

import { androidBetaFrom, comingSoon, downloadLinks, downloadState, withPlayReferrer } from "./downloads.ts";
import {
  ageLabel,
  dateParts,
  escapeHtml as x,
  headTags,
  isSegment,
  IS_PRODUCTION_SITE,
  isProductionSite,
  jsonLd,
  STAGING_BANNER,
  type Kind,
  type Meta,
  type ShareEvent,
  type ShareVenue,
  type Upcoming,
} from "./share.ts";

// Lucide icons (ISC), the design's set, inlined: the page loads no script.
const ICON: Record<string, string> = {
  pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  pinOff:
    '<path d="M12.75 7.09a3 3 0 0 1 2.16 2.16"/><path d="M17.072 17.072c-1.634 2.17-3.527 3.912-4.471 4.727a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 1.432-4.568"/><path d="m2 2 20 20"/><path d="M8.475 2.818A8 8 0 0 1 20 10c0 1.183-.31 2.377-.81 3.533"/><path d="M9.13 9.13a3 3 0 0 0 3.74 3.74"/>',
  linkOff:
    '<path d="M9 17H7A5 5 0 0 1 7 7"/><path d="M15 7h2a5 5 0 0 1 4 8"/><line x1="8" x2="12" y1="12" y2="12"/><line x1="2" x2="22" y1="2" y2="22"/>',
  users:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
};
const icon = (name: string, size: number) =>
  `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;

const CSS = `
:root{--ink:#0D0C0C;--surf:#242121;--raised:#2E2A2A;--t2:#B3AEAD;--t3:#9A9594;--orange:#FF7A1A;--fill:linear-gradient(135deg,#D83F0F 0%,#BB556B 50%,#925DA9 100%);--brand:"Satoshi",system-ui,-apple-system,sans-serif;--mono:"Geist Mono",ui-monospace,"SF Mono",Menlo,monospace}
*{box-sizing:border-box}
html{background:var(--ink);color:#fff;-webkit-text-size-adjust:100%}
body{margin:0;font:400 17px/24px var(--brand);-webkit-font-smoothing:antialiased}
a{color:inherit}
main{max-width:480px;margin:0 auto;padding:12px 20px 32px;display:flex;flex-direction:column;gap:14px}
.cover{position:relative;height:240px;border-radius:16px;overflow:hidden;background:var(--surf)}
.cover img{position:absolute;inset:0;width:100%;height:100%}
.cover .bg{object-fit:cover;filter:blur(24px) brightness(.45);transform:scale(1.1)}
.cover .fg{object-fit:contain}
.cover .dim{position:absolute;inset:0;background:rgba(13,12,12,.5)}
.band{position:absolute;left:0;right:0;top:50%;height:40px;margin-top:-20px;background:#fff;color:var(--ink);font:700 16px/40px var(--mono);letter-spacing:4px;text-align:center}
.band-flat{position:static;margin:12px 0 0;border-radius:12px}
h1{margin:0;font:700 26px/30px var(--brand);letter-spacing:-.4px;text-wrap:balance;overflow-wrap:anywhere}
.when{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.date{font:500 15px/20px var(--mono);color:var(--orange)}
.date.struck{color:var(--t3);text-decoration:line-through}
.chip{height:24px;padding:0 11px;border-radius:12px;background:var(--orange);color:var(--ink);font:700 12px/24px var(--mono);letter-spacing:.5px}
.place{display:flex;align-items:flex-start;gap:8px;font-size:15px;line-height:20px}
.place .i{flex:none;margin-top:2px;color:var(--t2)}
.place a{text-decoration:underline;text-underline-offset:3px}
.quiet{color:var(--t2)}
.blurb{color:var(--t2);font-size:15px;line-height:22px;white-space:pre-line;overflow-wrap:anywhere;margin:0}
.note{border-radius:14px;background:var(--surf);padding:12px 14px;color:var(--t2);font-size:15px;line-height:20px;margin:0}
.label{font:500 12px/16px var(--mono);letter-spacing:.5px;color:var(--t3);margin:4px 0 0;text-transform:uppercase}
.kicker{font:500 12px/16px var(--mono);letter-spacing:3px;color:var(--orange);margin:20px 0 0}
.venue-name{font:700 32px/36px var(--brand);letter-spacing:-.6px}
.list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:14px}
.row{border-radius:14px;background:var(--surf);padding:12px 14px;display:flex;align-items:center;gap:12px;text-decoration:none}
.row span{flex:1;min-width:0}
.row b{display:block;font:500 15px/20px var(--brand);overflow-wrap:anywhere}
.row small{display:block;font:400 12px/16px var(--mono);color:var(--t2)}
.row .i{color:var(--t3);flex:none}
.dock{display:flex;flex-direction:column;gap:10px;margin-top:4px}
.primary{min-height:56px;padding:8px 16px;text-align:center;border-radius:28px;background:var(--fill);display:flex;align-items:center;justify-content:center;font:700 16px/20px var(--brand);color:#fff;text-decoration:none}
.secondary{min-height:44px;padding:8px 16px;text-align:center;border-radius:22px;background:var(--surf);display:flex;align-items:center;justify-content:center;font:500 15px/20px var(--brand);color:#fff;text-decoration:none}
.foot{font:400 14px/20px var(--brand);color:var(--t2);text-align:center;margin:0}
.small{font-size:12px;line-height:16px;color:var(--t2)}
.refusal{margin-top:24px;border-radius:24px;background:var(--surf);padding:24px 20px 20px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:12px}
.refusal .well{width:56px;height:56px;border-radius:28px;background:var(--raised);display:flex;align-items:center;justify-content:center;color:var(--t2)}
.refusal h1{font:700 20px/26px var(--brand);letter-spacing:-.2px}
.refusal p{margin:0;color:var(--t2)}
.refusal .primary{align-self:stretch;margin-top:4px}
a:focus-visible{outline:2px solid #fff;outline-offset:3px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.env{position:fixed;bottom:0;left:0;right:0;z-index:9999;background:#facc15;color:#000;text-align:center;font:600 12px/16px var(--brand);padding:6px 12px}
main:has(~.env){padding-bottom:56px}
`;

const FONTSHARE = "https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700&amp;display=swap";
const GEIST = "https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500;700&amp;display=swap";
const FONTS =
  '<link rel="preconnect" href="https://api.fontshare.com"><link rel="preconnect" href="https://cdn.fontshare.com" crossorigin><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
  // Not render-blocking: the page paints in the fallback stack and swaps (media="print" until loaded).
  [FONTSHARE, GEIST].map((href) => `<link rel="stylesheet" href="${href}" media="print" onload="this.media='all'">`).join("") +
  `<noscript><link rel="stylesheet" href="${FONTSHARE}"><link rel="stylesheet" href="${GEIST}"></noscript>`;

export function document(meta: Meta, body: string, extraCss = ""): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0D0C0C">
<meta name="color-scheme" content="dark">
${headTags(meta)}
<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
${FONTS}
<style>${CSS}${extraCss}</style>
</head>
<body>
<main>
${body}
</main>
${IS_PRODUCTION_SITE ? "" : `<div role="status" class="env">${x(STAGING_BANNER)}</div>`}
</body>
</html>`;
}

/** The source tags insights/02's server accepts (admin lib/product-events.ts ACQUISITION_SOURCES): door QR, host link, invite, web, guest share. */
const SOURCES = ["door", "link", "invite", "web", "share"] as const;
export type Source = (typeof SOURCES)[number];

/** The source a page passes on: its ?s= when the server knows it, exactly as written, else none. Anything else is dropped, never echoed. */
export const sourceOf = (raw: string | null): Source | null => (SOURCES.find((s) => s === raw) ?? null);

/** The page a visitor arrived on, and the source that brought them (seo/21). */
export type Arrival = { kind: Kind; id: string; source: Source | null };

const appLink = (kind: Kind, id: string, source: Source | null) => `blendn://${kind}/${id}${source ? `?s=${source}` : ""}`;

/**
 * The install referrer a Play Store install hands the app on its first launch (client lib/arrivalLink.ts reads link=e/<id>
 * or v/<id>; client/25 reads the source after it), or null without a valid id. withPlayReferrer puts it on Play Store links only.
 */
export const installReferrer = (arrival: Arrival | null): string | null =>
  arrival && isSegment(arrival.id) ? `link=${arrival.kind === "event" ? "e" : "v"}/${arrival.id}${arrival.source ? `&s=${arrival.source}` : ""}` : null;

const ASK_HOST = "Android: ask the host for the testing link";

/** The download half of a share page's dock, for one visitor: whether it holds a link to install from, and the source to pass on. */
export type StoreLinks = { html: string; installable: boolean; source: Source | null };

/**
 * The honest store state: the download links (the first one filled), then the stores still to come. Production: the same
 * for everyone, as the rest of the site. Elsewhere (D-054) the beta path follows the visitor's user agent: an iPhone, iPad
 * or iPod gets the iOS links only, an Android the Android ones only (androidBetaFrom, else ASK_HOST), anything else both.
 */
export function storeLinks(ua: string | null = null, env: Record<string, string | undefined> = process.env, arrival: Arrival | null = null): StoreLinks {
  const production = isProductionSite(env);
  const ios = !production && /iPhone|iPad|iPod/.test(ua ?? "");
  const android = !production && !ios && /Android/.test(ua ?? "");
  // undefined, not null: no variable leaves downloads.ts's own Android beta in place.
  const androidLink = production ? downloadState("android") : downloadState("android", undefined, androidBetaFrom(env) ?? undefined);
  const offer = [...(android ? [] : [downloadState("ios")]), ...(ios ? [] : [androidLink])];
  const referrer = installReferrer(arrival);
  const links = downloadLinks(offer).map(
    (d, i) => `<a class="${i === 0 ? "primary" : "secondary"}" href="${x(withPlayReferrer(d.url ?? "", referrer))}" target="_blank" rel="noopener noreferrer">${x(d.label)}</a>`
  );
  const ask = !production && !ios && !androidLink.url ? `<p class="foot">${ASK_HOST}</p>` : "";
  const note = comingSoon();
  return { html: links.join("") + ask + (note ? `<p class="foot small">${x(note)}</p>` : ""), installable: links.length > 0, source: arrival?.source ?? null };
}

/**
 * The page is only seen without the app (universal links and App Links take app holders straight in), so the way to
 * install leads and blendn:// comes second (seo/10a). No app link (null) on a page it would only bring back to.
 */
export const openDock = (href: string | null, links: StoreLinks) =>
  `<div class="dock">${links.html}${
    href
      ? `<a class="secondary" href="${x(href)}">Already have Blend&#39;n? Open it</a>${links.installable ? '<p class="foot small">Installed Blend&#39;n? Open this link again and it opens in the app.</p>' : ""}`
      : ""
  }</div>`;
const dock = (kind: Kind, id: string | null, links: StoreLinks) => openDock(id ? appLink(kind, id, links.source) : "blendn://", links);

function upcomingList(list: Upcoming[]): string {
  const rows = list
    .filter((e) => isSegment(e.id))
    .map((e) => {
      const d = dateParts(e.startsAt, e.timezone);
      return `<li><a class="row" href="/e/${e.id}"><span><b>${x(e.title)}</b><small>${x(d.text.replace(",", " ·"))}</small></span>${icon("chevron", 16)}</a></li>`;
    });
  return `<ul class="list">${rows.join("")}</ul>`;
}

export function refusal(iconName: string, title: string, body: string): string {
  return `<section class="refusal"><div class="well">${icon(iconName, 28)}</div><h1>${title}</h1><p>${body}</p></section>`;
}

/** The one page for every reason an event or a venue cannot be shown (private, draft, deleted, suspended, unknown). */
export function unavailablePage(kind: Kind, meta: Meta, links: StoreLinks): string {
  const card =
    kind === "event"
      ? refusal("calendar", "This event isn&#39;t available", "It may be private, or no longer on Blend&#39;n. If someone sent you this, ask them in the app.")
      : refusal("pinOff", "This place isn&#39;t on Blend&#39;n", "The link may be old. Nothing else to see here.");
  return document(meta, `${card}${dock(kind, null, links)}`);
}

/** Our side failed (the API is down or not configured): no claim about the event either way. */
export function errorPage(kind: Kind, id: string, meta: Meta, links: StoreLinks): string {
  const what = kind === "event" ? "an event" : "a place";
  const card = refusal(kind === "event" ? "calendar" : "pinOff", `Someone shared ${what} with you`, "We couldn&#39;t load it just now. Open it in the Blend&#39;n app, or try again in a moment.");
  return document(meta, `${card}${dock(kind, isSegment(id) ? id : null, links)}`);
}

/** A public event for search, from the same values eventPage shows: nothing else (no end time, no host). */
function eventSchema(e: ShareEvent, url: string | null): object {
  const place = e.address ?? e.area;
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: e.title,
    startDate: e.startsAt,
    eventStatus: `https://schema.org/${e.state === "cancelled" ? "EventCancelled" : "EventScheduled"}`,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    ...((e.venue || place) && { location: { "@type": "Place", name: e.venue?.name ?? place, ...(place && { address: place }) } }),
    ...(e.state !== "ended" && e.description && { description: e.description }),
    ...(e.coverUrl && { image: e.coverUrl }),
    ...(url && { url }),
  };
}

export function eventPage(e: ShareEvent, meta: Meta, links = storeLinks()): string {
  const d = dateParts(e.startsAt, e.timezone);
  const cover = e.coverUrl
    ? `<div class="cover"><img class="bg" src="${x(e.coverUrl)}" alt="" width="440" height="240" decoding="async"><img class="fg" src="${x(e.coverUrl)}" alt="" width="440" height="240" fetchpriority="high">${e.state === "ended" ? '<div class="dim"></div>' : ""}${e.state === "cancelled" ? '<div class="band">CANCELLED</div>' : ""}</div>`
    : e.state === "cancelled"
      ? '<div class="band band-flat">CANCELLED</div>'
      : "";
  const venue = e.venue ? `<a href="/v/${e.venue.id}">${x(e.venue.name)}</a>` : "";
  // Unlisted: the area and nothing finer (R6). Public: the venue, then the street, else the area.
  const rest = e.indexable ? (e.address ?? e.area) : e.area;
  const place =
    venue || rest
      ? `<p class="place" style="margin:0">${icon("pin", 16)}<span>${venue}${venue && rest ? ' <span class="quiet">· ' : '<span class="quiet">'}${rest ? x(rest) : ""}</span></span></p>`
      : "";
  const after =
    e.state === "ended"
      ? `<p class="note">This event has ended.</p>${e.venue && e.venueUpcoming.length ? `<p class="label">Coming up at ${x(e.venue.name)}</p>${upcomingList(e.venueUpcoming)}` : ""}`
      : e.description
        ? `<p class="blurb">${x(e.description)}</p>`
        : "";
  const status = e.state === "cancelled" ? "Cancelled. " : "";
  // Unlisted pages are noindex: nothing for search.
  const schema = e.indexable ? jsonLd(eventSchema(e, meta.url)) : "";
  const body = `${cover}
<h1>${x(e.title)}</h1>
<div class="when"><span class="date${e.state === "cancelled" ? " struck" : ""}"><span class="sr">${status}</span>${x(d.line)} ${x(d.zone)}</span><span class="chip" aria-label="Adults ${x(ageLabel(e.minAge))}">${x(ageLabel(e.minAge))}</span></div>
${place}
${after}
${dock("event", e.id, links)}
<p class="foot">Meet who&#39;s there on the night.</p>
${schema}`;
  return document(meta, body);
}

export function venuePage(v: ShareVenue, meta: Meta, links: StoreLinks): string {
  const sub = [v.typeLabel, [v.area, v.city].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
  const body = `<p class="kicker">VENUE</p>
<h1 class="venue-name">${x(v.name)}</h1>
${sub ? `<p class="quiet" style="margin:0;font-size:15px;line-height:20px">${x(sub)}</p>` : ""}
${v.address ? `<p class="place quiet" style="margin:0;font-size:14px">${icon("pin", 16)}<span>${x(v.address)}</span></p>` : ""}
<p class="label">Coming up</p>
${v.upcoming.length ? upcomingList(v.upcoming) : '<p class="note">Nothing public on the calendar right now.</p>'}
${dock("venue", v.id, links)}
<p class="foot small">No live data on this page: not who&#39;s here, not how busy.</p>`;
  return document(meta, body);
}
