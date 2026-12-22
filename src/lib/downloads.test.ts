// node --test src/lib/downloads.test.ts
// Gate 11: every store and beta link on the site reads one config file, with a coming-soon state and a beta path.
import { mock, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { appStoreMeta, comingSoon, downloadLinks, downloadState, offerFor, platformsAnswer } from "./downloads.ts";
import { pageSchema, PAGES } from "./pageMeta.ts";
import { storeLinks } from "./sharePage.ts";
import { handle as sharePage } from "../../api/share.ts";
import { handle as crewPage } from "../../api/crew.ts";

const STORE = "https://apps.apple.com/app/blendn/id1234567890";
const PLAY = "https://play.google.com/store/apps/details?id=com.matryxsociallabs.blendn";
const BETA = "https://testflight.apple.com/join/abc";

test("each platform is in the store, in beta or coming soon, with the label and link for that state", () => {
  assert.deepEqual(downloadState("ios", STORE, BETA), { platform: "ios", state: "store", url: STORE, label: "Download on the App Store" });
  assert.deepEqual(downloadState("android", PLAY, null), { platform: "android", state: "store", url: PLAY, label: "Get it on Google Play" });
  assert.deepEqual(downloadState("ios", null, BETA), { platform: "ios", state: "beta", url: BETA, label: "Join the iPhone beta" });
  assert.deepEqual(downloadState("android", null, BETA), { platform: "android", state: "beta", url: BETA, label: "Join the Android beta" });
  assert.deepEqual(downloadState("ios", null, null), { platform: "ios", state: "soon", url: null, label: "Coming soon to the App Store" });
  assert.deepEqual(downloadState("android", null, null), { platform: "android", state: "soon", url: null, label: "Coming soon to Google Play" });
});

test("the shipped config always offers a way in, a store before a beta, and names the stores still to come", () => {
  const all = [downloadState("ios"), downloadState("android")];
  const links = downloadLinks();
  assert.ok(links.length >= 1, "at least one link to the app");
  for (const d of links) assert.match(d.url ?? "", /^https:\/\//, d.label);
  assert.doesNotMatch(links.map((d) => d.state).join(), /beta.*store/);
  assert.equal(comingSoon() === null, all.every((d) => d.state === "store"));
  for (const d of all.filter((d) => d.state !== "store")) assert.ok(platformsAnswer().includes(d.platform === "ios" ? "App Store" : "Google Play"), d.platform);
});

test("a store link comes first, hides that platform's beta and leaves the other platform alone", () => {
  const live = [downloadState("ios", null, BETA), downloadState("android", PLAY, BETA)];
  assert.deepEqual(downloadLinks(live).map((d) => d.label), ["Get it on Google Play", "Join the iPhone beta"]);
  assert.equal(comingSoon(live), "Coming soon to the App Store");
  const both = [downloadState("ios", STORE, BETA), downloadState("android", PLAY, null)];
  assert.equal(comingSoon(both), null);
  assert.equal(platformsAnswer(both), "On iPhone, get Blend’n from the App Store. On Android, get it from Google Play.");
});

test("the App Store banner and the app's download link exist only once the App Store link is set", () => {
  assert.equal(appStoreMeta(downloadState("ios", null, BETA)), null);
  assert.equal(appStoreMeta(downloadState("ios", STORE, null)), '<meta name="apple-itunes-app" content="app-id=1234567890" />');
  const listed = downloadState("ios").state === "store";
  assert.equal(appStoreMeta() !== null, listed);
  assert.equal("downloadUrl" in (pageSchema(PAGES.find((p) => p.path === "/")!) ?? {}), listed);
});

test("share pages lead with the first download link, filled, offer every other one and say which stores are still to come", () => {
  const { html, installable } = storeLinks();
  const [first, ...rest] = downloadLinks();
  assert.ok(html.startsWith(`<a class="primary" href="${first.url}" target="_blank" rel="noopener noreferrer">${first.label}</a>`));
  assert.ok(installable);
  for (const d of rest) assert.ok(html.includes(`<a class="secondary" href="${d.url}" target="_blank" rel="noopener noreferrer">${d.label}</a>`), d.label);
  const note = comingSoon();
  if (note) assert.ok(html.includes(note));
  else assert.ok(!html.includes("Coming soon"));
});

test("no call site reads the raw URLs: every link goes through downloadState", () => {
  const src = fileURLToPath(new URL("..", import.meta.url));
  const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/(downloads(\.test)?|availability\.test|dock\.test|source\.test)\.ts$/.test(f));
  const raw = /\b(IOS|ANDROID)_(BETA|STORE)_URL\b|betaLinks\.ts|@\/lib\/betaLinks|testflight\.apple\.com|apps\.apple\.com|play\.google\.com/;
  assert.deepEqual(files.filter((f) => raw.test(readFileSync(join(src, f), "utf8"))), []);
});

// ── D-054: off production, the beta path follows the visitor's platform (SCRUM-1459) ──

const UA = {
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  ipad: "Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1",
  desktop: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  whatsapp: "WhatsApp/2.24.22.79 A",
  none: null,
} as const;
const EVENT_ID = "aaf46500-7352-4bdd-85ea-4f037434bfbd";
const STAGING_ENV = { SITE_URL: "https://staging.blendn.app", SHARE_API_ORIGIN: "https://staging-api.blendn.app" };
const PRODUCTION_ENV = { SHARE_API_ORIGIN: "https://api.blendn.app" };
const PLAY_BETA = "https://play.google.com/apps/internaltest/4701234567890?hl=en&x=1";
const ASK = "Android: ask the host for the testing link";
/** Production's share-page download links (D-054 kept them the same for every visitor; seo/10a made the first one the filled button). */
const TODAY =
  '<a class="primary" href="https://testflight.apple.com/join/V4HRASgg" target="_blank" rel="noopener noreferrer">Join the iPhone beta</a><p class="foot small">Coming soon to the App Store and Google Play</p>';

const event = { available: true, event: { id: EVENT_ID, title: "Pilot night", description: "A night.", startsAt: "2026-11-28T08:30:00.000Z", timezone: "Asia/Kolkata", state: "upcoming", indexable: true, minAge: 18, place: { area: "Bengaluru" } } };
const api = (async () => new Response(JSON.stringify(event), { status: 200, headers: { "content-type": "application/json" } })) as unknown as typeof fetch;

async function page(env: Record<string, string>, ua: string | null, path = `/api/share?kind=event&id=${EVENT_ID}`) {
  const request = new Request(`https://staging.blendn.app${path}`, { headers: ua ? { "user-agent": ua } : {} });
  const handle = path.startsWith("/api/crew") ? crewPage : sharePage;
  const res = await handle(request, env as NodeJS.ProcessEnv, api);
  return { res, html: await res.text() };
}

test("production: every user agent, with or without the variable, gets today's links, cache and no Vary", async () => {
  assert.deepEqual(storeLinks(), { html: TODAY, installable: true, source: null });
  for (const ua of Object.values(UA)) {
    assert.deepEqual(storeLinks(ua, { ...PRODUCTION_ENV, ANDROID_BETA_URL: PLAY_BETA }), { html: TODAY, installable: true, source: null }, String(ua));
    const { res, html } = await page({ ...PRODUCTION_ENV, ANDROID_BETA_URL: PLAY_BETA }, ua);
    const { html: plain } = await page(PRODUCTION_ENV, UA.desktop);
    assert.equal(html, plain, String(ua));
    assert.ok(html.includes(TODAY), String(ua));
    assert.equal(res.headers.get("cache-control"), "public, max-age=0, s-maxage=60, stale-while-revalidate=600");
    assert.equal(res.headers.get("vary"), null);
  }
});

test("staging, Android, no variable: the plain line, and no TestFlight or Play link", async () => {
  const { html } = await page(STAGING_ENV, UA.android);
  assert.ok(html.includes(`<p class="foot">${ASK}</p>`));
  assert.ok(!html.includes("testflight.apple.com"));
  assert.ok(!html.includes("play.google.com"));
  assert.ok(html.includes("Coming soon to the App Store and Google Play"));
});

test("staging, Android, variable set: the Play link (escaped), no TestFlight, no plain line", async () => {
  const { html } = await page({ ...STAGING_ENV, ANDROID_BETA_URL: PLAY_BETA }, UA.android);
  assert.ok(html.includes(`<a class="primary" href="${PLAY_BETA.replace("&", "&amp;")}" target="_blank" rel="noopener noreferrer">Join the Android beta</a>`));
  assert.ok(!html.includes("testflight.apple.com"));
  assert.ok(!html.includes(ASK));
});

test("staging, iPhone or iPad: TestFlight only, whatever the variable", async () => {
  for (const ua of [UA.iphone, UA.ipad])
    for (const env of [STAGING_ENV, { ...STAGING_ENV, ANDROID_BETA_URL: PLAY_BETA }]) {
      const { html } = await page(env, ua);
      assert.match(html, /<a class="primary" href="https:\/\/testflight\.apple\.com\/join\/[^"]+" target="_blank" rel="noopener noreferrer">Join the iPhone beta<\/a>/, ua);
      assert.ok(!html.includes("play.google.com") && !html.includes("Android beta"), ua);
      assert.ok(!html.includes(ASK), ua);
    }
});

test("staging, desktop, link-preview bots and no user agent: both, and the card's tags", async () => {
  for (const ua of [UA.desktop, UA.whatsapp, UA.none]) {
    const unset = (await page(STAGING_ENV, ua)).html;
    assert.ok(unset.includes("Join the iPhone beta") && unset.includes(ASK), String(ua));
    const set = (await page({ ...STAGING_ENV, ANDROID_BETA_URL: PLAY_BETA }, ua)).html;
    assert.ok(set.includes("Join the iPhone beta") && set.includes("Join the Android beta") && !set.includes(ASK), String(ua));
    for (const tag of ["og:title", "og:description", "og:image"]) assert.ok(set.includes(`<meta property="${tag}" content=`), `${ua} ${tag}`);
  }
});

test("staging: a variable that is not an https://play.google.com/ link counts as unset and is logged by name only", async () => {
  const warn = mock.method(console, "warn", () => {});
  try {
    for (const bad of ["http://play.google.com/apps/internaltest/1", "javascript:alert(1)", "https://evil.example/play.google.com", "https://play.google.com.evil.example/x", "https://u:p@play.google.com/x", "https://play.google.com:8443/x", "not a url"]) {
      warn.mock.resetCalls();
      const { html } = await page({ ...STAGING_ENV, ANDROID_BETA_URL: bad }, UA.android);
      assert.ok(html.includes(ASK), bad);
      assert.ok(!html.includes("Join the Android beta"), bad);
      assert.equal(warn.mock.callCount(), 1, bad);
      const logged = JSON.stringify(warn.mock.calls[0].arguments);
      assert.ok(logged.includes("ANDROID_BETA_URL"), bad);
      assert.ok(!logged.includes(bad), bad);
    }
  } finally {
    warn.mock.restore();
  }
});

test("staging: share pages are never kept in a shared cache (they differ by user agent); crew pages follow the platform too", async () => {
  const venue = { available: true, venue: { id: EVENT_ID, name: "Farmhouse", indexable: true, upcoming: [] } };
  const warn = mock.method(console, "warn", () => {});
  try {
    for (const kind of ["event", "venue"])
      for (const [status, production] of [[200, "public, max-age=0, s-maxage=60, stale-while-revalidate=600"], [404, "public, max-age=0, s-maxage=60, stale-while-revalidate=600"], [503, "public, max-age=0, s-maxage=10"]] as const) {
        const body = status === 200 ? JSON.stringify(kind === "event" ? event : venue) : "{}";
        const fetcher = (async () => new Response(body, { status })) as unknown as typeof fetch;
        const get = async (env: Record<string, string>) => {
          const res = await sharePage(new Request(`https://staging.blendn.app/api/share?kind=${kind}&id=${EVENT_ID}`, { headers: { "user-agent": UA.android } }), env as NodeJS.ProcessEnv, fetcher);
          return { cache: res.headers.get("cache-control"), html: await res.text() };
        };
        const staging = await get(STAGING_ENV);
        assert.equal(staging.cache, "private, no-store", `${kind} ${status}`);
        assert.ok(staging.html.includes(ASK) && !staging.html.includes("testflight.apple.com"), `${kind} ${status}`);
        // Production: its own cache on every path, today's links, and a bad variable is never even read.
        const prod = await get({ ...PRODUCTION_ENV, ANDROID_BETA_URL: "javascript:alert(1)" });
        assert.equal(prod.cache, production, `${kind} ${status}`);
        assert.ok(prod.html.includes(TODAY), `${kind} ${status}`);
      }
    assert.equal(warn.mock.callCount(), 0);
  } finally {
    warn.mock.restore();
  }
  const crew = await page(STAGING_ENV, UA.android, "/api/crew?token=dead");
  assert.equal(crew.res.headers.get("cache-control"), "private, no-store");
  assert.ok(crew.html.includes(ASK) && !crew.html.includes("testflight.apple.com"));
  const crewIphone = await page(STAGING_ENV, UA.iphone, "/api/crew?token=dead");
  assert.ok(crewIphone.html.includes("Join the iPhone beta") && !crewIphone.html.includes(ASK));
});

// seo/10 (SCRUM-738): the one rule both the share pages and the static friend invite use to pick a visitor's beta path.
test("offerFor: off production a platform gets its own beta only; production and unknown browsers get both", () => {
  const beta = "https://play.google.com/apps/internaltest/4701234567890";
  const staging = { production: false, androidBeta: beta };
  const platforms = (ua: string | null, path = staging) => offerFor(ua, path).map((d) => `${d.platform}:${d.url}`);
  const ios = `ios:${downloadState("ios").url}`;
  assert.deepEqual(platforms(UA.iphone), [ios]);
  assert.deepEqual(platforms(UA.ipad), [ios]);
  assert.deepEqual(platforms("Mozilla/5.0 (iPhone; Android-ish webview)"), [ios], "an iPhone UA naming Android is still an iPhone");
  assert.deepEqual(platforms(UA.android), [`android:${beta}`]);
  assert.deepEqual(platforms(null), [ios, `android:${beta}`]);
  assert.deepEqual(platforms(UA.android, { production: true, androidBeta: null }), [ios, `android:${downloadState("android").url}`]);
});
