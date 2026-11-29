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
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { handle as sharePage } from "../../api/share.ts";
import { handle as crewPage } from "../../api/crew.ts";
import { downloadState } from "./downloads.ts";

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
const CREW = { success: true, data: { name: "Nebula", emblemSeed: "915144f67a81cebb", size: 4, invitedBy: { name: "Arjun" } } };
/** Every server-rendered page a share link can land on: found, gone, and our side failing. */
const PAGES = [
  ...(["event", "venue"] as const).flatMap((kind) => [
    { name: `${kind} found`, path: `/api/share?kind=${kind}&id=${ID}`, api: json(200, kind === "event" ? EVENT : VENUE) },
    { name: `${kind} unavailable`, path: `/api/share?kind=${kind}&id=${ID}`, api: json(404, {}) },
    { name: `${kind} failed`, path: `/api/share?kind=${kind}&id=${ID}`, api: json(503, {}) },
  ]),
  { name: "crew live", path: `/api/crew?token=${TOKEN}`, api: json(200, CREW) },
  { name: "crew dead", path: `/api/crew?token=${TOKEN}`, api: json(404, {}) },
  { name: "crew failed", path: `/api/crew?token=${TOKEN}`, api: json(500, {}) },
];

async function render(path: string, api: typeof fetch, env: object, ua: string): Promise<string> {
  const handle = path.startsWith("/api/crew") ? crewPage : sharePage;
  const res = await handle(new Request(`https://staging.blendn.app${path}`, { headers: { "user-agent": ua } }), env as NodeJS.ProcessEnv, api);
  return res.text();
}

const amp = (s: string) => s.replaceAll("&", "&amp;");
const hrefs = (html: string, cls: string) => [...html.matchAll(new RegExp(`<a class="${cls}" href="([^"]*)"`, "g"))].map((m) => m[1]);

/** The rule, on one page: one filled button and it installs, or none at all; the app link second, as a secondary. */
function assertDock(html: string, first: string | null, label: string) {
  const primaries = hrefs(html, "primary");
  if (first) assert.deepEqual(primaries, [amp(first)], `${label}: the one filled button is the download link`);
  else assert.deepEqual(primaries, [], `${label}: nothing to install, so no filled button`);
  assert.ok(!html.includes(`class="primary" href="blendn:`), `${label}: never a filled blendn:// button`);
  assert.ok(!html.includes("Don&#39;t have Blend&#39;n yet?"), `${label}: no "Don't have Blend'n yet?" before a link that already comes first`);
  const open = html.indexOf('href="blendn://');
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
      for (const p of PAGES) assertDock(await render(p.path, p.api, config.env, ua), first, p.name);
    });

test("staging Android with no Play link: the plain line stays, the app link is a secondary, no filled button", async () => {
  const html = await render(PAGES[0].path, PAGES[0].api, STAGING, UA.android);
  assert.ok(html.includes('<p class="foot">Android: ask the host for the testing link</p>'));
  assert.ok(html.includes(`<a class="secondary" href="blendn://event/${ID}">${OPEN}</a>`));
  assert.ok(!html.includes('class="primary"'));
});

// The friend invite (/f/<token>) is the React site's page, the same for every visitor: render it as the browser builds it.
let friend = "";
const out = mkdtempSync(join(ROOT, "node_modules", ".dock-test-"));
before(async () => {
  const file = join(out, "friend.mjs");
  await build({
    entryPoints: [join(ROOT, "src/pages/FriendInvite.tsx")],
    outfile: file,
    bundle: true,
    format: "esm",
    platform: "node",
    jsx: "automatic",
    packages: "external",
    logLevel: "error",
    plugins: [{ name: "at-alias", setup: (b) => b.onResolve({ filter: /^@\// }, (a) => b.resolve(`./${a.path.slice(2)}`, { resolveDir: join(ROOT, "src"), kind: a.kind })) }],
  });
  const { default: FriendInvite } = await import(pathToFileURL(file).href);
  friend = renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [`/f/${TOKEN}`] }, createElement(Routes, null, createElement(Route, { path: "/f/:token", element: createElement(FriendInvite) }))),
  );
});
after(() => rmSync(out, { recursive: true, force: true }));

test("friend invite: the download link is the filled button, then the app link, then what to do after installing", () => {
  const actions = [...friend.matchAll(/<a href="([^"]*)"[^>]*class="([^"]*)"[^>]*>(.*?)<\/a>/g)].filter((m) => m[1] !== "/");
  assert.equal(actions[0]?.[1], TESTFLIGHT, "the first action installs");
  assert.match(actions[0][2], /bg-\[#F97316\]/, "and it is the filled one");
  const open = actions.findIndex((m) => m[1].startsWith("blendn://"));
  assert.ok(open > 0, "the app link comes after the download link");
  assert.equal(actions[open][1], `blendn://f/${TOKEN}`);
  assert.match(actions[open][2], /button-secondary/);
  assert.match(actions[open][3], /^Already have Blend’n\? Open it/);
  assert.ok(!friend.includes("Don’t have Blend’n yet?"));
  assert.ok(friend.includes("Installed Blend’n? Open this link again and it opens in the app."));
});
