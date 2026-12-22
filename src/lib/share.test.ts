// node --test src/lib/share.test.ts   (Node 22.18+ runs TypeScript directly)
//
// The share pages and cards (Flow 16): what a stranger holding a link may be told. The privacy
// rules (an unlisted event is its area and nothing finer), escaping, id validation, the cover's
// SSRF guard, and that every failure still answers with a page or a card. No network: the share
// API, the mark and the cover are fakes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ImageResponse } from "@vercel/og";
import { handle as sharePage } from "../../api/share.ts";
import { handle as ogCard } from "../../api/og.ts";
import {
  allowedCover,
  apiOrigin,
  dateParts,
  eventMeta,
  headTags,
  isSegment,
  lookup,
  parseEvent,
  placeLine,
} from "./share.ts";
import { eventPage } from "./sharePage.ts";
import { cardFonts, fetchCover, fontFaces, OG_H, OG_W, venueCard } from "./shareCard.ts";

const ID = "d6908246-a2cc-496c-a3ed-64bbb4fe7494";
const VENUE_ID = "1bb4f953-7072-4da3-886a-ef4d354b3dcc";
const ORIGIN = "https://www.blendn.app";
const ENV = { SHARE_API_ORIGIN: "https://staging-api.blendn.app" };
const HOSTS = ["blendn-media.fly.storage.tigris.dev"];

/** The share API's body for an event, as lib/share-public.ts builds it. */
const apiEvent = (over: Record<string, unknown> = {}, place: Record<string, unknown> = {}) => ({
  available: true,
  event: {
    id: ID,
    title: "Warehouse Techno: Kitty Ko After Dark",
    description: "Two headliners.\n\nGuest list only.",
    startsAt: "2026-10-31T16:30:00.000Z",
    endsAt: "2026-10-31T21:30:00.000Z",
    timezone: "Asia/Kolkata",
    state: "upcoming",
    indexable: true,
    minAge: 21,
    place: { venue: { id: VENUE_ID, name: "Kitty Ko" }, name: "Kitty Ko", address: "Seshadripuram, Bengaluru", area: "Bengaluru", ...place },
    coverUrl: "https://blendn-media.fly.storage.tigris.dev/events/abc.jpg",
    venueUpcoming: [{ id: "7b52a78b-8369-414b-a469-65791f5236f8", title: "Vinyl Night", startsAt: "2026-11-06T15:30:00.000Z", endsAt: "x", timezone: "Asia/Kolkata" }],
    ...over,
  },
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** A fetch that answers the share API with `api` and records what it was asked. */
function fakeFetch(api: () => Response | Promise<Response>, extra: (url: string) => Response | null = () => null) {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const fetcher = (async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
    return extra(url) ?? (url.includes("/api/public/share/") ? api() : new Response("not here", { status: 404 }));
  }) as typeof fetch;
  return { fetcher, calls };
}

// ── ids ─────────────────────────────────────────────────

test("an id is the app's SEGMENT: letters, digits, _ and -, 1 to 64", () => {
  for (const ok of [ID, "a", "A_b-9", "x".repeat(64)]) assert.ok(isSegment(ok), ok);
  for (const bad of ["", "x".repeat(65), "../x", "a/b", "a b", "a%2fb", "<script>", "a?b", "a&kind=venue", null, 7]) assert.ok(!isSegment(bad), String(bad));
});

test("a bad id is never sent to the API", async () => {
  const { fetcher, calls } = fakeFetch(() => json(apiEvent()));
  for (const id of ["../admin", "a/b", "", "x".repeat(65)]) assert.deepEqual(await lookup("event", id, ENV, null, fetcher), { status: "unavailable" });
  assert.equal(calls.length, 0);
});

// ── reading the API ─────────────────────────────────────

test("an unlisted event keeps the area and nothing finer, whatever the API sent (R6)", () => {
  // The API already strips these; a regression there must not reach a card.
  const e = parseEvent(apiEvent({ indexable: false, title: "Beta Testers' Mixer" }), ID)!;
  assert.equal(e.venue, null);
  assert.equal(e.address, null);
  assert.equal(e.description, null);
  assert.equal(e.coverUrl, null);
  assert.deepEqual(e.venueUpcoming, []);
  assert.equal(e.area, "Bengaluru");
  assert.equal(placeLine(e), "Bengaluru");

  const page = eventPage(e, eventMeta(e, ORIGIN));
  for (const leak of ["Kitty Ko", "Seshadripuram", "Guest list", "/v/", "abc.jpg", "Vinyl Night"]) assert.ok(!page.includes(leak), leak);
  assert.match(page, /<meta name="robots" content="noindex, nofollow">/);
  assert.doesNotMatch(page, /rel="canonical"|og:url/);
});

test("a public event names its venue and links it; the page says nothing the API did not", () => {
  const e = parseEvent(apiEvent(), ID)!;
  assert.equal(placeLine(e), "Kitty Ko · Bengaluru");
  const page = eventPage(e, eventMeta(e, ORIGIN));
  assert.ok(page.includes(`href="/v/${VENUE_ID}"`));
  assert.ok(page.includes(`href="blendn://event/${ID}"`));
  assert.ok(page.includes("21+"));
  assert.match(page, new RegExp(`<link rel="canonical" href="${ORIGIN}/e/${ID}">`));
  // S1 and the never-shareable list: the API sends no host, no attendee and no count, so none is drawn.
  for (const word of ["Hosted by", "going", "regular", "attendee"]) assert.ok(!page.toLowerCase().includes(word.toLowerCase()), word);
});

test("a body that is not this event is unavailable", () => {
  assert.equal(parseEvent({ available: false }, ID), null);
  assert.equal(parseEvent(apiEvent({ id: "someone-else" }), ID), null);
  assert.equal(parseEvent(apiEvent({ title: "  " }), ID), null);
  assert.equal(parseEvent(apiEvent({ startsAt: "never" }), ID), null);
  assert.equal(parseEvent("<html>", ID), null);
});

test("the proxy headers go with the secret, and only then", async () => {
  const secret = "s".repeat(40);
  const withSecret = fakeFetch(() => json(apiEvent()));
  await lookup("event", ID, { ...ENV, SHARE_PROXY_SECRET: secret }, "203.0.113.9", withSecret.fetcher);
  assert.equal(withSecret.calls[0].url, `https://staging-api.blendn.app/api/public/share/events/${ID}`);
  assert.equal(withSecret.calls[0].headers["x-share-proxy"], secret);
  assert.equal(withSecret.calls[0].headers["x-share-client"], "203.0.113.9");

  const without = fakeFetch(() => json(apiEvent()));
  await lookup("venue", VENUE_ID, ENV, "203.0.113.9", without.fetcher);
  assert.equal(without.calls[0].url, `https://staging-api.blendn.app/api/public/share/venues/${VENUE_ID}`);
  assert.equal(without.calls[0].headers["x-share-proxy"], undefined);
  assert.equal(without.calls[0].headers["x-share-client"], undefined);
});

test("404 is unavailable; anything else that fails is our error, never 'unavailable'", async () => {
  const at = (res: () => Response | Promise<Response>) => lookup("event", ID, ENV, null, fakeFetch(res).fetcher);
  assert.equal((await at(() => json({ available: false }, 404))).status, "unavailable");
  assert.equal((await at(() => json({ available: false, retry: true }, 503))).status, "error");
  assert.equal((await at(() => json({}, 429))).status, "error");
  assert.equal((await at(() => Promise.reject(new Error("down")))).status, "error");
  assert.equal((await at(() => new Response("not json"))).status, "error");
});

test("SHARE_API_ORIGIN must be https (or http on localhost)", async () => {
  assert.equal(apiOrigin("https://api.blendn.app/x"), "https://api.blendn.app");
  assert.equal(apiOrigin("http://localhost:3000"), "http://localhost:3000");
  for (const bad of [undefined, "", "api.blendn.app", "http://api.blendn.app", "ftp://x"]) assert.equal(apiOrigin(bad), null, String(bad));
  assert.equal((await lookup("event", ID, {}, null, fakeFetch(() => json(apiEvent())).fetcher)).status, "error");
});

// ── escaping ────────────────────────────────────────────

test("a title or description cannot break out of the page or its tags", () => {
  const evil = `</title><script>alert(1)</script>"><img src=x onerror=alert(2)>'`;
  const e = parseEvent(apiEvent({ title: evil, description: evil }, { name: evil, address: evil, venue: { id: VENUE_ID, name: evil } }), ID)!;
  const meta = eventMeta(e, ORIGIN);
  const page = eventPage(e, meta);
  assert.ok(!page.includes("<script>"));
  assert.ok(!page.includes("<img src=x"));
  assert.equal(page.match(/<\/title>/g)?.length, 1);
  assert.ok(headTags(meta).includes(`<meta property="og:title" content="&lt;/title&gt;&lt;script&gt;alert(1)&lt;/script&gt;&quot;&gt;&lt;img src=x onerror=alert(2)&gt;&#39;">`));
  assert.ok(page.includes("&lt;/title&gt;&lt;script&gt;"));
});

// ── structured data ─────────────────────────────────────

/** The page's JSON-LD blocks, parsed. */
const ldJson = (page: string) =>
  [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

test("an indexable event's page carries one schema.org Event, built from what the page shows", () => {
  const e = parseEvent(apiEvent(), ID)!;
  const blocks = ldJson(eventPage(e, eventMeta(e, ORIGIN)));
  assert.equal(blocks.length, 1);
  assert.deepEqual(blocks[0], {
    "@context": "https://schema.org",
    "@type": "Event",
    name: "Warehouse Techno: Kitty Ko After Dark",
    startDate: "2026-10-31T16:30:00.000Z",
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: { "@type": "Place", name: "Kitty Ko", address: "Seshadripuram, Bengaluru" },
    description: "Two headliners.\n\nGuest list only.",
    image: "https://blendn-media.fly.storage.tigris.dev/events/abc.jpg",
    url: `${ORIGIN}/e/${ID}`,
  });
});

test("a cancelled event says so; with no venue the place is the area; an ended event shows no blurb, so has none", () => {
  const cancelled = parseEvent(apiEvent({ state: "cancelled", coverUrl: null }, { venue: null, address: null }), ID)!;
  const [c] = ldJson(eventPage(cancelled, eventMeta(cancelled, ORIGIN)));
  assert.equal(c.eventStatus, "https://schema.org/EventCancelled");
  assert.deepEqual(c.location, { "@type": "Place", name: "Bengaluru", address: "Bengaluru" });
  assert.equal(c.image, undefined);

  const ended = parseEvent(apiEvent({ state: "ended" }), ID)!;
  const [x] = ldJson(eventPage(ended, eventMeta(ended, ORIGIN)));
  assert.equal(x.eventStatus, "https://schema.org/EventScheduled");
  assert.equal(x.description, undefined);
});

test("an unlisted event's page has no structured data (it is noindex)", () => {
  const e = parseEvent(apiEvent({ indexable: false }), ID)!;
  assert.deepEqual(ldJson(eventPage(e, eventMeta(e, ORIGIN))), []);
  assert.doesNotMatch(eventPage(e, eventMeta(e, ORIGIN)), /<script/);
});

test("a title, venue or address with </script> or <!-- cannot leave the JSON-LD", () => {
  const evil = `</script><script>alert(1)</script><!--`;
  const e = parseEvent(apiEvent({ title: evil, description: evil }, { address: evil, venue: { id: VENUE_ID, name: evil } }), ID)!;
  const page = eventPage(e, eventMeta(e, ORIGIN));
  assert.equal(page.match(/<script/g)?.length, 1);
  assert.equal(page.match(/<\/script>/g)?.length, 1);
  assert.ok(!page.includes("<!--"));
  const [ld] = ldJson(page);
  assert.equal(ld.name, evil);
  assert.equal(ld.location.name, evil);
  assert.equal(ld.location.address, evil);
});

// ── dates ───────────────────────────────────────────────

test("the date is the event's own zone, not the server's", () => {
  const ist = dateParts("2026-10-31T16:30:00.000Z", "Asia/Kolkata");
  assert.deepEqual(ist.stack, { day: "SAT", num: "31", month: "OCT", time: "10:00 PM" });
  assert.equal(ist.line, "SAT 31 OCT · 10:00 PM");
  assert.equal(ist.text, "Sat 31 Oct, 10 PM");
  assert.equal(ist.zone, "IST");

  const toronto = dateParts("2026-10-31T16:30:00.000Z", "America/Toronto");
  assert.equal(toronto.line, "SAT 31 OCT · 12:30 PM");
  assert.equal(toronto.text, "Sat 31 Oct, 12:30 PM");
  assert.equal(toronto.zone, "EDT");

  assert.equal(dateParts("2026-09-05T03:30:00.000Z", "Asia/Kolkata").stack.month, "SEP");
  assert.equal(dateParts("2026-10-31T16:30:00.000Z", "Not/AZone").zone, "UTC");
});

// ── the cover ───────────────────────────────────────────

test("a cover is fetched only from the bucket, over https, under events/", () => {
  const ok = "https://blendn-media.fly.storage.tigris.dev/events/abc.jpg";
  assert.equal(allowedCover(ok, HOSTS), ok);
  assert.equal(allowedCover(`${ok}?x=1#y`, HOSTS), ok);
  assert.equal(allowedCover("https://BLENDN-MEDIA.fly.storage.tigris.dev/events/abc.jpg", HOSTS), ok);
  for (const bad of [
    "http://blendn-media.fly.storage.tigris.dev/events/abc.jpg",
    "https://evil.example/events/abc.jpg",
    "https://blendn-media.fly.storage.tigris.dev.evil.example/events/abc.jpg",
    "https://user:pw@blendn-media.fly.storage.tigris.dev/events/abc.jpg",
    "https://blendn-media.fly.storage.tigris.dev:8443/events/abc.jpg",
    "https://blendn-media.fly.storage.tigris.dev/avatars/abc.jpg",
    "https://blendn-media.fly.storage.tigris.dev/events/",
    "https://blendn-media.fly.storage.tigris.dev/events/../avatars/a.jpg",
    "https://blendn-media.fly.storage.tigris.dev/events%2f..%2favatars/a.jpg",
    "https://169.254.169.254/events/a.jpg",
    "file:///etc/passwd",
    "not a url",
    null,
  ])
    assert.equal(allowedCover(bad, HOSTS), null, String(bad));
  assert.equal(allowedCover(ok, []), null, "no COVER_HOSTS is no covers");
});

test("a cover that redirects, is not a JPEG or PNG, or is too big, is not drawn", async () => {
  const url = "https://blendn-media.fly.storage.tigris.dev/events/abc.jpg";
  let init: RequestInit | undefined;
  const serve = (res: Response) => (async (_: unknown, i?: RequestInit) => ((init = i), res)) as typeof fetch;
  assert.match((await fetchCover(url, serve(new Response("jpg", { headers: { "content-type": "image/jpeg" } }))))!, /^data:image\/jpeg;base64,/);
  assert.equal(init?.redirect, "error");
  assert.equal(await fetchCover(url, serve(new Response("<svg/>", { headers: { "content-type": "image/svg+xml" } }))), null);
  assert.equal(await fetchCover(url, serve(new Response("x", { headers: { "content-type": "image/png", "content-length": String(6 * 1024 * 1024) } }))), null);
  assert.equal(await fetchCover(url, serve(new Response("x", { status: 403, headers: { "content-type": "image/png" } }))), null);
  assert.equal(await fetchCover(url, (async () => Promise.reject(new TypeError("redirect"))) as typeof fetch), null);
  assert.equal(await fetchCover(null), null);
});

test("Fontshare's and Google's CSS give a TrueType URL per weight", () => {
  const css = `@font-face { font-family: 'Satoshi'; src: url('//cdn.fontshare.com/a.woff2') format('woff2'), url('//cdn.fontshare.com/a.ttf') format('truetype'); font-weight: 700; }
@font-face { font-family: 'Geist Mono'; font-weight: 500; src: url(https://fonts.gstatic.com/b.ttf) format('truetype'); }`;
  assert.deepEqual(fontFaces(css), [
    { weight: 700, url: "https://cdn.fontshare.com/a.ttf" },
    { weight: 500, url: "https://fonts.gstatic.com/b.ttf" },
  ]);
});

// ── the drawing ─────────────────────────────────────────

test("a long city keeps its place on a venue card's one line", async () => {
  // The library's own font, so no network. Were the city cut away whole, the two pictures would be the same.
  const draw = async (city: string) => {
    const venue = { id: VENUE_ID, name: "Toit", typeLabel: "Performing arts", area: null, address: null, city, indexable: true, upcoming: [] };
    const card = venueCard(venue, { markSvg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>' });
    return Buffer.from(await new ImageResponse(card as never, { width: OG_W, height: OG_H }).arrayBuffer());
  };
  const [one, other] = [await draw("Thiruvananthapuram"), await draw("Visakhapatnamvisakha")];
  assert.equal(one.toString("latin1", 1, 4), "PNG");
  assert.ok(!one.equals(other), "the city is not on the card");
});

test("each card gets its own copy of the fonts", async (t) => {
  const face = (weight: number) => `@font-face { font-weight: ${weight}; src: url(https://fonts.example/${weight}.ttf) format('truetype'); }`;
  t.mock.method(globalThis, "fetch", async (url: string | URL) => new Response(String(url).endsWith(".ttf") ? "a font" : face(500) + face(700)));
  const [first, second] = [await cardFonts(), await cardFonts()];
  assert.equal(first.length, 4);
  assert.deepEqual(first, second);
  first.forEach((font, i) => assert.notEqual(font.data, second[i].data));
});

// ── the functions ───────────────────────────────────────

const request = (path: string) => new Request(`https://www.blendn.app${path}`, { headers: { "x-real-ip": "203.0.113.9" } });

test("a crawler that runs no script reads the event's own tags", async () => {
  const res = await sharePage(request(`/api/share?kind=event&id=${ID}`), ENV, fakeFetch(() => json(apiEvent())).fetcher);
  const html = await res.text();
  assert.equal(res.status, 200);
  assert.match(res.headers.get("cache-control")!, /s-maxage=60, stale-while-revalidate/);
  assert.ok(html.includes('<meta property="og:title" content="Warehouse Techno: Kitty Ko After Dark">'));
  assert.ok(html.includes('<meta property="og:description" content="Sat 31 Oct, 10 PM · Kitty Ko, Bengaluru">'));
  assert.ok(html.includes(`<meta property="og:image" content="https://www.blendn.app/api/og/event/${ID}">`));
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'));
  // No script runs: the one script tag is the event's JSON-LD.
  assert.doesNotMatch(html, /<script(?! type="application\/ld\+json">)/);
  assert.equal(ldJson(html)[0]["@type"], "Event");
});

test("unavailable is one page, a 200 with the generic card (crawlers draw nothing for a 404); our failure is the generic card too", async () => {
  const gone = await sharePage(request(`/api/share?kind=event&id=${ID}`), ENV, fakeFetch(() => json({ available: false }, 404)).fetcher);
  const goneHtml = await gone.text();
  assert.equal(gone.status, 200);
  assert.equal(gone.headers.get("x-robots-tag"), "noindex");
  assert.ok(goneHtml.includes("This event isn&#39;t available"));
  assert.ok(goneHtml.includes('<meta property="og:image" content="https://www.blendn.app/og/og-event-link.png">'));

  const venueGone = await (await sharePage(request(`/api/share?kind=venue&id=${VENUE_ID}`), ENV, fakeFetch(() => json({ available: false }, 404)).fetcher)).text();
  assert.ok(venueGone.includes("This place isn&#39;t on Blend&#39;n"));

  const down = await sharePage(request(`/api/share?kind=event&id=${ID}`), ENV, fakeFetch(() => json({ retry: true }, 503)).fetcher);
  assert.equal(down.status, 200);
  assert.match(down.headers.get("cache-control")!, /s-maxage=10$/);
  const downHtml = await down.text();
  assert.ok(downHtml.includes("Someone shared an event with you"));
  assert.ok(downHtml.includes(`blendn://event/${ID}`));

  // The route's catch-all passes no id at all.
  const noId = await sharePage(request("/api/share?kind=event"), ENV, fakeFetch(() => json(apiEvent())).fetcher);
  assert.ok((await noId.text()).includes("This event isn&#39;t available"));
});

test("the card falls back to the static image when there is no event, or anything fails", async () => {
  const gone = await ogCard(request(`/api/og?kind=event&id=${ID}`), ENV, fakeFetch(() => json({ available: false }, 404)).fetcher);
  assert.equal(gone.status, 302);
  assert.equal(gone.headers.get("location"), "https://www.blendn.app/og/og-event-link.png");

  // The event is there, but the mark cannot be fetched: still an image, never a 500.
  const broken = await ogCard(request(`/api/og?kind=venue&id=${VENUE_ID}`), ENV, fakeFetch(() => json({ available: true, venue: { id: VENUE_ID, name: "Toit" } })).fetcher);
  assert.equal(broken.status, 302);
  assert.equal(broken.headers.get("location"), "https://www.blendn.app/og/og-default.png");
});
