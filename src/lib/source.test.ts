// node --test src/lib/source.test.ts
// seo/21 (SCRUM-1318): the door QR and every tagged link open /e/<id>?s=<source>; the page passes the source on to the
// app (blendn://event/<id>?s=<source>) and to a Play Store install (referrer=link=e/<id>&s=<source>), so the install it
// brings counts where it came from. Only insights/02's five values are passed on; anything else is dropped unseen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { handle as sharePage } from "../../api/share.ts";
import { withPlayReferrer } from "./downloads.ts";
import { installReferrer, sourceOf } from "./sharePage.ts";

const ID = "3d90533f-24c5-4d98-8a78-b44150a7b7b4";
const STORE = "https://play.google.com/store/apps/details?id=com.matryxsociallabs.blendn";
const TESTING = "https://play.google.com/apps/internaltest/4701234567890";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const STAGING = { SITE_URL: "https://staging.blendn.app", SHARE_API_ORIGIN: "https://staging-api.blendn.app", ANDROID_BETA_URL: TESTING };
const PRODUCTION = { SHARE_API_ORIGIN: "https://api.blendn.app" };
const EVENT = { available: true, event: { id: ID, title: "A Carnatic Vocal Evening", startsAt: "2026-12-05T13:30:00.000Z", timezone: "Asia/Kolkata", state: "upcoming", indexable: true, minAge: 18, place: { area: "Bengaluru" } } };
const VENUE = { available: true, venue: { id: ID, name: "Chowdiah Memorial Hall", indexable: true, upcoming: [] } };

async function page(query: string, env: object = STAGING, kind = "event", status = 200) {
  const api = (async () => new Response(JSON.stringify(kind === "event" ? EVENT : VENUE), { status })) as unknown as typeof fetch;
  const res = await sharePage(new Request(`https://staging.blendn.app/api/share?kind=${kind}&id=${ID}${query}`, { headers: { "user-agent": ANDROID } }), env as NodeJS.ProcessEnv, api);
  return { res, html: await res.text() };
}

test("the source passed on is one of the five the server accepts, exactly as written; anything else is none", () => {
  for (const s of ["door", "link", "invite", "web", "share"]) assert.equal(sourceOf(s), s);
  for (const s of [null, "", "DOOR", "door ", " door", "Door", "evil<script>", "door&s=link", "door%00", "x".repeat(200), "__proto__", "toString"]) assert.equal(sourceOf(s), null, String(s));
});

test("?s=door: the app link carries it, on the event and the venue page", async () => {
  assert.ok((await page("&s=door")).html.includes(`href="blendn://event/${ID}?s=door"`));
  assert.ok((await page("&s=share", STAGING, "venue")).html.includes(`href="blendn://venue/${ID}?s=share"`));
  assert.ok((await page("&s=door", PRODUCTION)).html.includes(`href="blendn://event/${ID}?s=door"`));
});

test("no source, or one the server does not know: the page is byte for byte the page with no ?s=", async () => {
  const bare = (await page("")).html;
  assert.ok(bare.includes(`href="blendn://event/${ID}"`));
  for (const bad of ["evil%3Cscript%3E", "DOOR", "door%20", "%22%3E%3Cimg%20src%3Dx%3E", "javascript:alert(1)", "__proto__", ""])
    assert.equal((await page(`&s=${bad}`)).html, bare, bad);
});

test("the unavailable page keeps its bare app link; the page for a failed lookup passes the source on", async () => {
  assert.ok((await page("&s=door", STAGING, "event", 404)).html.includes('href="blendn://"'));
  assert.ok((await page("&s=door", STAGING, "event", 503)).html.includes(`href="blendn://event/${ID}?s=door"`));
});

test("a Play listing link on the page carries the referrer, the source included only when it is a known one", async () => {
  const listing = { ...STAGING, ANDROID_BETA_URL: STORE };
  assert.ok((await page("&s=door", listing)).html.includes(`href="${STORE}&amp;referrer=link%3De%2F${ID}%26s%3Ddoor"`));
  assert.ok((await page("&s=evil", listing)).html.includes(`href="${STORE}&amp;referrer=link%3De%2F${ID}"`));
});

test("the Play testing link is never given a referrer (only a Play Store install carries one)", async () => {
  const { html } = await page("&s=door");
  assert.ok(html.includes(`href="${TESTING}"`));
  assert.ok(!html.includes("referrer="));
});

test("a Play Store link gets the referrer the app reads: link=e/<id>, then the source", () => {
  const door = installReferrer({ kind: "event", id: ID, source: "door" });
  assert.equal(door, `link=e/${ID}&s=door`);
  assert.equal(withPlayReferrer(STORE, door), `${STORE}&referrer=link%3De%2F${ID}%26s%3Ddoor`);
  assert.equal(withPlayReferrer(STORE, installReferrer({ kind: "venue", id: ID, source: null })), `${STORE}&referrer=link%3Dv%2F${ID}`);
  for (const other of [TESTING, "https://testflight.apple.com/join/abc", "https://apps.apple.com/app/blendn/id1"]) assert.equal(withPlayReferrer(other, door), other, other);
  assert.equal(installReferrer({ kind: "event", id: "../x", source: "door" }), null);
  assert.equal(installReferrer(null), null);
  assert.equal(withPlayReferrer(STORE, null), STORE);
});

test("production keeps the per-URL public cache: a tagged page is its own URL, so it is never served for another", async () => {
  const tagged = await page("&s=door", PRODUCTION);
  const bare = await page("", PRODUCTION);
  assert.equal(tagged.res.headers.get("cache-control"), bare.res.headers.get("cache-control"));
  assert.equal(tagged.res.headers.get("vary"), null);
  assert.ok(!bare.html.includes("s=door"));
});
