// node --test src/lib/dock.test.ts
// seo/10a (SCRUM-1523): a share page is only ever seen by someone without the app (universal links and App Links take
// app holders straight in), so its one filled button is the way to install, never blendn://, which does nothing for
// them. "Already have Blend'n? Open it" comes second. Every kind (event, venue, crew, friend), every platform, under
// the production and the staging configuration.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { loadConfigFromFile } from "vite";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { handle as sharePage } from "../../api/share.ts";
import { handle as crewPage } from "../../api/crew.ts";
import { betaPathFrom, downloadState } from "./downloads.ts";
import { isProductionSite } from "./share.ts";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const ID = "3d90533f-24c5-4d98-8a78-b44150a7b7b4";
const TOKEN = "AbCdEfGhIjKlMnOpQrStU_";
/** The iOS link from the one config (TestFlight today, the App Store once listed). */
const TESTFLIGHT = downloadState("ios").url!;
/** A Play testing link, as the staging ANDROID_BETA_URL variable carries it (this file is exempt from the raw-URL check for it). */
const PLAY = "https://play.google.com/apps/internaltest/4701234567890";
const OPEN = "Already have Blend&#39;n? Open it";
const INSTALLED = "Installed Blend&#39;n? Open this link again and it opens in the app.";
const UA = {
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  desktop: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
} as const;
const STAGING = { SITE_URL: "https://staging.blendn.app", SHARE_API_ORIGIN: "https://staging-api.blendn.app" };
/** Each configuration, and the download link each platform should be offered first there (null: none to offer). */
const CONFIGS = [
  { name: "production", env: { SHARE_API_ORIGIN: "https://api.blendn.app", ANDROID_BETA_URL: PLAY }, first: { iphone: TESTFLIGHT, android: TESTFLIGHT, desktop: TESTFLIGHT } },
  { name: "staging, Play link set", env: { ...STAGING, ANDROID_BETA_URL: PLAY }, first: { iphone: TESTFLIGHT, android: PLAY, desktop: TESTFLIGHT } },
  { name: "staging, no Play link", env: STAGING, first: { iphone: TESTFLIGHT, android: null, desktop: TESTFLIGHT } },
] as const;

const json = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
const EVENT = { available: true, event: { id: ID, title: "A Carnatic Vocal Evening", startsAt: "2026-12-05T13:30:00.000Z", timezone: "Asia/Kolkata", state: "upcoming", indexable: true, minAge: 18, place: { area: "Bengaluru" } } };
const VENUE = { available: true, venue: { id: ID, name: "Chowdiah Memorial Hall", indexable: true, upcoming: [] } };
const DEAD = { success: false, errorCode: "NOT_FOUND", reasonCode: "INVITE_UNAVAILABLE" };
const CREW = { success: true, data: { name: "Nebula", emblemSeed: "915144f67a81cebb", size: 4, invitedBy: { name: "Arjun" } } };
/** Every server-rendered page a share link can land on: found, gone, and our side failing. Only a dead crew link has no app link. */
const PAGES = [
  ...(["event", "venue"] as const).flatMap((kind) => [
    { name: `${kind} found`, path: `/api/share?kind=${kind}&id=${ID}`, api: json(200, kind === "event" ? EVENT : VENUE), app: true },
    { name: `${kind} unavailable`, path: `/api/share?kind=${kind}&id=${ID}`, api: json(404, {}), app: true },
    { name: `${kind} failed`, path: `/api/share?kind=${kind}&id=${ID}`, api: json(503, {}), app: true },
  ]),
  { name: "crew live", path: `/api/crew?token=${TOKEN}`, api: json(200, CREW), app: true },
  { name: "crew dead", path: `/api/crew?token=${TOKEN}`, api: json(404, DEAD), app: false },
  { name: "crew failed", path: `/api/crew?token=${TOKEN}`, api: json(500, {}), app: true },
];

async function render(path: string, api: typeof fetch, env: object, ua: string): Promise<string> {
  const handle = path.startsWith("/api/crew") ? crewPage : sharePage;
  const res = await handle(new Request(`https://staging.blendn.app${path}`, { headers: { "user-agent": ua } }), env as NodeJS.ProcessEnv, api);
  return res.text();
}

const amp = (s: string) => s.replace(/&/g, "&amp;");
const hrefs = (html: string, cls: string) => [...html.matchAll(new RegExp(`<a class="${cls}" href="([^"]*)"`, "g"))].map((m) => m[1]);

/** The rule, on one page: one filled button and it installs, or none at all; the app link second, as a secondary. */
function assertDock(html: string, first: string | null, app: boolean, label: string) {
  const primaries = hrefs(html, "primary");
  assert.equal(html.match(/class="primary"/g)?.length ?? 0, primaries.length, `${label}: every filled button is an <a class="primary" href>`);
  if (first) assert.deepEqual(primaries, [amp(first)], `${label}: the one filled button is the download link`);
  else assert.deepEqual(primaries, [], `${label}: nothing to install, so no filled button`);
  assert.ok(!html.includes(`class="primary" href="blendn:`), `${label}: never a filled blendn:// button`);
  assert.ok(!html.includes("Don&#39;t have Blend&#39;n yet?"), `${label}: no "Don't have Blend'n yet?" before a link that already comes first`);
  const open = html.indexOf('href="blendn://');
  assert.equal(open !== -1, app, `${label}: the app link is there unless the link is dead`);
  if (open !== -1) {
    assert.match(html.slice(html.lastIndexOf("<a ", open)), /^<a class="secondary" href="blendn:\/\/[^"]*">Already have Blend&#39;n\? Open it<\/a>/, `${label}: the app link is a secondary`);
    if (first) assert.ok(html.indexOf('class="primary"') < open, `${label}: the download link comes before the app link`);
  }
  assert.equal(html.includes(INSTALLED), Boolean(first) && open !== -1, `${label}: the after-install line only when there is something to install and a link to reopen`);
}

for (const config of CONFIGS)
  for (const [platform, ua] of Object.entries(UA))
    test(`${config.name}, ${platform}: every share page leads with the download link, never blendn://`, async () => {
      const first = config.first[platform as keyof typeof UA];
      for (const p of PAGES) assertDock(await render(p.path, p.api, config.env, ua), first, p.app, p.name);
    });

test("staging Android with no Play link: the plain line stays, the app link is a secondary, no filled button", async () => {
  const html = await render(PAGES[0].path, PAGES[0].api, STAGING, UA.android);
  assert.ok(html.includes('<p class="foot">Android: ask the host for the testing link</p>'));
  assert.ok(html.includes(`<a class="secondary" href="blendn://event/${ID}">${OPEN}</a>`));
  assert.ok(!html.includes('class="primary"'));
});

// The friend invite (/f/<token>) is the React site's static page: render it as the browser builds it, once per
// configuration (vite.config.ts bakes __BETA_PATH__ in at build, as the deploy does) and for a given browser.
type Friend = (token: string, ua?: string) => string;
const friends = new Map<string, Friend>();
let friend: Friend;
let out = "";
const asBrowser = (ua: string | undefined, render: () => string) => {
  if (ua === undefined) return render();
  const saved = Object.getOwnPropertyDescriptor(globalThis, "navigator")!;
  Object.defineProperty(globalThis, "navigator", { value: { userAgent: ua }, configurable: true });
  try {
    return render();
  } finally {
    Object.defineProperty(globalThis, "navigator", saved);
  }
};
before(async () => {
  out = mkdtempSync(join(ROOT, "node_modules", ".dock-test-"));
  for (const c of CONFIGS) {
    const file = join(out, `friend-${friends.size}.mjs`);
    await build({
      entryPoints: [join(ROOT, "src/pages/FriendInvite.tsx")],
      outfile: file,
      bundle: true,
      format: "esm",
      platform: "node",
      jsx: "automatic",
      packages: "external",
      logLevel: "error",
      define: { __BETA_PATH__: JSON.stringify(betaPathFrom(c.env, isProductionSite(c.env))) },
      plugins: [{ name: "at-alias", setup: (b) => b.onResolve({ filter: /^@\// }, (a) => b.resolve(`./${a.path.slice(2)}`, { resolveDir: join(ROOT, "src"), kind: a.kind })) }],
    });
    const { default: FriendInvite } = await import(pathToFileURL(file).href);
    friends.set(c.name, (token, ua) =>
      asBrowser(ua, () =>
        renderToStaticMarkup(
          createElement(MemoryRouter, { initialEntries: [`/f/${token}`] }, createElement(Routes, null, createElement(Route, { path: "/f/:token", element: createElement(FriendInvite) }))),
        ),
      ),
    );
  }
  friend = friends.get("production")!;
});
after(() => out && rmSync(out, { recursive: true, force: true }));

const actionsOf = (html: string) => [...html.matchAll(/<a href="([^"]*)"[^>]*class="([^"]*)"[^>]*>(.*?)<\/a>/g)].filter((m) => m[1] !== "/");

test("friend invite: the download link is the filled button, then the app link, then what to do after installing", () => {
  const html = friend(TOKEN);
  const actions = actionsOf(html);
  assert.equal(actions[0]?.[1], TESTFLIGHT, "the first action installs");
  assert.match(actions[0][2], /bg-\[#F97316\]/, "and it is the filled one");
  const open = actions.findIndex((m) => m[1].startsWith("blendn://"));
  assert.ok(open > 0, "the app link comes after the download link");
  assert.equal(actions[open][1], `blendn://f/${TOKEN}`);
  assert.match(actions[open][2], /button-secondary/);
  assert.match(actions[open][3], /^Already have Blend’n\? Open it/);
  assert.ok(!html.includes("Don’t have Blend’n yet?"));
  assert.ok(html.includes("Installed Blend’n? Open this link again and it opens in the app."));
});

test("friend invite with a token the app never mints: still the filled download link, and no app link or reopen line", () => {
  const html = friend("nope");
  const [first] = actionsOf(html);
  assert.equal(first?.[1], TESTFLIGHT);
  assert.match(first[2], /bg-\[#F97316\]/, "and it is the filled one");
  assert.ok(!html.includes("blendn://"));
  assert.ok(!html.includes("Installed Blend’n?"));
});

// seo/10 drive (SCRUM-738): on staging an Android visitor to /f/<token> was offered a filled "Join the iOS beta". The
// friend page now follows the visitor's platform exactly as the share pages do, and production stays one page for all.
for (const c of CONFIGS)
  for (const ua of ["iphone", "android", "desktop"] as const)
    test(`friend invite, ${c.name}, ${ua}: the filled button is the same first link the share pages offer`, () => {
      const html = friends.get(c.name)!(TOKEN, UA[ua]);
      const filled = actionsOf(html).filter((m) => /bg-\[#F97316\]/.test(m[2]));
      const want = c.first[ua];
      if (want === null) return assert.equal(filled.length, 0, "nothing to install, so no filled button");
      assert.equal(filled.length, 1);
      assert.equal(filled[0][1], want);
      if (!/^production/.test(c.name) && ua === "android") assert.ok(!html.includes(TESTFLIGHT), "no iOS link for Android");
      if (!/^production/.test(c.name) && ua === "iphone") assert.ok(!html.includes("play.google.com"), "no Play link for iPhone");
      if (c.name === "staging, Play link set" && ua === "desktop") assert.ok(html.includes(PLAY), "a desktop visitor is offered both");
      assert.ok(html.indexOf(want) < html.indexOf(`blendn://f/${TOKEN}`), "the app link still comes after it");
    });

// The static page reads __BETA_PATH__ at render and is never prerendered, so a build without the define would throw on
// /f/<token>: pin that vite.config.ts defines it from the same rule the share pages use.
test("vite.config.ts bakes the build's beta path in as __BETA_PATH__", async () => {
  const loaded = await loadConfigFromFile({ command: "build", mode: "production" }, join(ROOT, "vite.config.ts"), ROOT, "silent");
  const define = loaded?.config.define ?? {};
  assert.deepEqual(JSON.parse(String(define.__BETA_PATH__)), betaPathFrom(process.env, isProductionSite(process.env)));
});
