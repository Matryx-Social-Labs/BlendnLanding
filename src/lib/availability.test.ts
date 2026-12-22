// node --test src/lib/availability.test.ts
// SCRUM-1644, SCRUM-690: every place that offers the app, in every state of the one config, for an iPhone, an Android and a
// desktop visitor. Each configuration is the site's own code with only the four values at the top of downloads.ts replaced,
// which is all release day does. The last row replaces nothing: it pins what the site offers today.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build, type Plugin } from "esbuild";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

type Platform = "ios" | "android";
type State = "store" | "beta" | "soon";
type Config = { name: string; replace: boolean; ios: State; android: State; url: Record<Platform, string>; offered: Platform[]; note: string | null };

const URLS = {
  ios: { store: "https://apps.apple.com/app/blendn/id1234567890", beta: "https://testflight.apple.com/join/abc", soon: "" },
  android: { store: "https://play.google.com/store/apps/details?id=com.matryxsociallabs.blendn", beta: "https://play.google.com/apps/testing/com.matryxsociallabs.blendn", soon: "" },
} as const;
const LABEL = {
  ios: { store: "Download on the App Store", beta: "Join the iPhone beta", soon: "" },
  android: { store: "Get it on Google Play", beta: "Join the Android beta", soon: "" },
} as const;
/** The iPhone beta's words. The FAQ answers its question with a yes first; the download section, which asks nothing, starts here. */
const BETA = "Join the beta through TestFlight, Apple’s app for testing new apps. You’ll get an early build, and things will change between updates.";
const SAYS = {
  ios: {
    store: "On iPhone, get Blend’n from the App Store.",
    beta: `On iPhone, yes. ${BETA}`,
    soon: "The iPhone app is coming soon.",
  },
  android: { store: "On Android, get it from Google Play.", beta: "On Android, the beta is open now.", soon: "Android is coming." },
} as const;
/** The download section while the beta is open on iPhone and Android has no link; in any other state it is the plain buttons. */
const JOIN = [
  "You’ll get an early build of Blend’n: things will change from one update to the next, and some of it will break. We’re starting in Bengaluru.",
  "On your iPhone, tap the button. On a computer, point your iPhone’s camera at the code.",
  "You’ll need TestFlight, Apple’s app for testing new apps. Install it first, then tap or scan again to get Blend’n.",
  "Android is coming. There’s no test link yet.",
  "Something odd, confusing or broken? Take a screenshot in the app and send it through TestFlight, or write to support@blendn.app.",
];
const QR = /<img [^>]*src="\/iphone-qr\.svg"[^>]*>/;
const APPLE = "Coming soon to the App Store";
const GOOGLE = "Coming soon to Google Play";
const NEITHER = "Coming soon to the App Store and Google Play";
const NOT_YET = { [APPLE]: "Blend’n is not in the App Store yet.", [GOOGLE]: "Blend’n is not in Google Play yet.", [NEITHER]: "Blend’n is not in the App Store or Google Play yet." };

/** iPhone state, Android state, the buttons in order (the first is the header's pill), the note under them. */
const TABLE: [State, State, Platform[], string | null][] = [
  ["store", "store", ["ios", "android"], null],
  ["store", "beta", ["ios", "android"], GOOGLE],
  ["store", "soon", ["ios"], GOOGLE],
  ["beta", "store", ["android", "ios"], APPLE],
  ["beta", "beta", ["ios", "android"], NEITHER],
  ["beta", "soon", ["ios"], NEITHER],
  ["soon", "store", ["android"], APPLE],
  ["soon", "beta", ["android"], NEITHER],
  ["soon", "soon", [], NEITHER],
];
const CONFIGS: Config[] = [
  ...TABLE.map(([ios, android, offered, note]) => ({
    name: `iPhone ${ios}, Android ${android}`,
    replace: true,
    ios,
    android,
    url: { ios: URLS.ios[ios], android: URLS.android[android] },
    offered,
    note,
  })),
  // Today, as shipped: changes with the four values, and only with them.
  { name: "today", replace: false, ios: "beta", android: "soon", url: { ios: "https://testflight.apple.com/join/V4HRASgg", android: "" }, offered: ["ios"], note: NEITHER },
];

const UA = {
  iPhone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  Android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  desktop: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
} as const;
type Visitor = keyof typeof UA;
const SITES = {
  production: { SHARE_API_ORIGIN: "https://api.blendn.app" },
  staging: { SITE_URL: "https://staging.blendn.app", SHARE_API_ORIGIN: "https://staging-api.blendn.app" },
} as const;

const ID = "3d90533f-24c5-4d98-8a78-b44150a7b7b4";
const TOKEN = "AbCdEfGhIjKlMnOpQrStU_";
const EVENT = { available: true, event: { id: ID, title: "A Carnatic Vocal Evening", startsAt: "2026-12-05T13:30:00.000Z", timezone: "Asia/Kolkata", state: "upcoming", indexable: true, minAge: 18, place: { area: "Bengaluru" } } };
const VENUE = { available: true, venue: { id: ID, name: "Chowdiah Memorial Hall", indexable: true, upcoming: [] } };
const CREW = { success: true, data: { name: "Nebula", emblemSeed: "915144f67a81cebb", size: 4, invitedBy: { name: "Arjun" } } };
const answer = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

/** The pages the server renders behind a link from the app: found, and not. */
const SHARED: { name: string; handler: "share" | "crew"; query: string; api: typeof fetch }[] = [
  { name: "/e", handler: "share", query: `/api/share?kind=event&id=${ID}`, api: answer(200, EVENT) },
  { name: "/e unavailable", handler: "share", query: `/api/share?kind=event&id=${ID}`, api: answer(404, {}) },
  { name: "/v", handler: "share", query: `/api/share?kind=venue&id=${ID}`, api: answer(200, VENUE) },
  { name: "/v failed", handler: "share", query: `/api/share?kind=venue&id=${ID}`, api: answer(503, {}) },
  { name: "/c", handler: "crew", query: `/api/crew?token=${TOKEN}`, api: answer(200, CREW) },
];

type Handler = (request: Request, env: NodeJS.ProcessEnv, api: typeof fetch) => Promise<Response>;
type Site = {
  Navbar: ComponentType;
  Hero: ComponentType;
  FAQ: ComponentType;
  Newsletter: ComponentType;
  Footer: ComponentType;
  FriendInvite: ComponentType;
  share: Handler;
  crew: Handler;
  PAGES: { path: string }[];
  pageHead: (page: { path: string }) => string;
};
const ENTRY = `
  ${["Navbar", "Hero", "FAQ", "Newsletter", "Footer"].map((name) => `export { default as ${name} } from "../../src/components/${name}.tsx";`).join("\n")}
  export { default as FriendInvite } from "../../src/pages/FriendInvite.tsx";
  export { handle as share } from "../../api/share.ts";
  export { handle as crew } from "../../api/crew.ts";
  export { PAGES, pageHead } from "../../src/lib/pageMeta.ts";
`;

const alias: Plugin = {
  name: "at-alias",
  setup: (b) => b.onResolve({ filter: /^@\// }, (a) => b.resolve(`./${a.path.slice(2)}`, { resolveDir: join(ROOT, "src"), kind: a.kind })),
};
/**
 * Release day, in a build: the four values in downloads.ts, and nothing else. The changed copy is a file, not text handed to
 * esbuild: Tailwind reads the tests too, and the name of that esbuild option is a class, which would end up in the live CSS.
 */
function withUrls({ ios, android, url }: Config, copy: string): Plugin {
  const values = {
    IOS_STORE_URL: ios === "store" ? url.ios : null,
    ANDROID_STORE_URL: android === "store" ? url.android : null,
    // A listed platform keeps its beta link in the file, as it will on the day: the store has to win over it.
    IOS_BETA_URL: ios === "soon" ? null : URLS.ios.beta,
    ANDROID_BETA_URL: android === "soon" ? null : URLS.android.beta,
  };
  let source = readFileSync(join(ROOT, "src/lib/downloads.ts"), "utf8");
  for (const [name, value] of Object.entries(values)) {
    const line = new RegExp(`^const ${name}: string \\| null = .*;$`, "m");
    assert.match(source, line, name);
    source = source.replace(line, `const ${name}: string | null = ${JSON.stringify(value)};`);
  }
  writeFileSync(copy, source);
  return { name: "release-day", setup: (b) => b.onResolve({ filter: /\/downloads(\.ts)?$/ }, () => ({ path: copy })) };
}

const sites = new Map<string, Site>();
let out = "";
const logError = console.error;
before(async () => {
  // The router warns once per render that a layout effect does nothing on the server: thousands of lines here. Nothing else is dropped.
  console.error = (...args) => void (String(args[0]).startsWith("Warning: useLayoutEffect does nothing on the server") || logError(...args));
  // Inside node_modules: the bundles import react and friends, which resolve from there.
  out = mkdtempSync(join(ROOT, "node_modules", ".availability-test-"));
  const entry = join(out, "entry.ts");
  writeFileSync(entry, ENTRY);
  await Promise.all(
    CONFIGS.map(async (config, i) => {
      const outfile = join(out, `site-${i}.mjs`);
      await build({
        entryPoints: [entry],
        outfile,
        bundle: true,
        format: "esm",
        platform: "node",
        jsx: "automatic",
        packages: "external",
        logLevel: "error",
        plugins: [alias, ...(config.replace ? [withUrls(config, join(out, `downloads-${i}.ts`))] : [])],
      });
      sites.set(config.name, await import(pathToFileURL(outfile).href));
    }),
  );
});
after(() => {
  console.error = logError;
  if (out) rmSync(out, { recursive: true, force: true });
});

/** A component as this visitor's browser builds it: /f/<token> reads the user agent, and __BETA_PATH__, which vite.config.ts bakes in. */
function browser(Component: ComponentType, ua: string, production = true): string {
  const saved = Object.getOwnPropertyDescriptor(globalThis, "navigator")!;
  Object.defineProperty(globalThis, "navigator", { value: { userAgent: ua }, configurable: true });
  Object.assign(globalThis, { __BETA_PATH__: { production, androidBeta: null } });
  try {
    return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [`/f/${TOKEN}`] }, createElement(Routes, null, createElement(Route, { path: "/f/:token", element: createElement(Component) }))));
  } finally {
    Object.defineProperty(globalThis, "navigator", saved);
  }
}

const shared = async (site: Site, page: (typeof SHARED)[number], ua: string, env: object) =>
  (await site[page.handler](new Request(`https://www.blendn.app${page.query}`, { headers: { "user-agent": ua } }), env as NodeJS.ProcessEnv, page.api)).text();

/** Every link to a store or a beta, as "label > address", in page order. Play's install referrer is source.test.ts's. */
const LINK = /<a [^>]*href="(https:\/\/(?:testflight\.apple\.com|apps\.apple\.com|play\.google\.com)\/[^"]*)"[^>]*>(.*?)<\/a>/g;
const links = (html: string) =>
  [...html.matchAll(LINK)].map(
    ([, href, label]) => `${label.replace(/<[^>]+>/g, "")} > ${href.replace(/&amp;/g, "&").replace(/&referrer=.*$/, "")}`,
  );
const notes = (html: string) => html.match(/Coming soon to [^<]+/g) ?? [];
/** The words on the page: no tags, and not the FAQ's structured data, which says them too. */
const words = (html: string) => html.replace(/<script.*?<\/script>/gs, "").replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'");

for (const config of CONFIGS)
  for (const visitor of Object.keys(UA) as Visitor[])
    test(`${config.name}, ${visitor}: every place offers the same buttons and note`, async () => {
      const site = sites.get(config.name)!;
      const link = (p: Platform) => `${LABEL[p][config[p]]} > ${config.url[p]}`;
      const all = config.offered.map(link);
      const note = config.note ? [config.note] : [];
      const check = (place: string, html: string, buttons: string[], said = note) => {
        assert.deepEqual(links(html), buttons, `${place}: buttons`);
        assert.deepEqual(notes(html), said, `${place}: note`);
        // An invite's address holds its token.
        for (const [link] of html.matchAll(LINK)) assert.match(link, / rel="noopener noreferrer"/, `${place}: sends no Referer`);
        for (const p of ["ios", "android"] as const)
          if (config[p] !== "store") assert.ok(!html.includes(LABEL[p].store), `${place}: no "${LABEL[p].store}" without a listing`);
      };

      // The site's own pages are one page for every visitor.
      check("header", browser(site.Navbar, UA[visitor]), [...all.slice(0, 1), ...all]);
      const hero = browser(site.Hero, UA[visitor]);
      check("hero", hero, all, []);
      const coming = (["ios", "android"] as const).filter((p) => config[p] === "soon").map((p) => SAYS[p].soon);
      const states = [config.ios, config.android];
      const early = states.includes("beta") && !states.includes("store");
      const starts = early ? "An early build, Bengaluru first." : "Bengaluru first.";
      assert.ok(hero.includes(`>${[starts, ...coming].join(" ")}<`), "hero: an early build or not, where it starts, and what is still coming");
      check("footer", browser(site.Footer, UA[visitor]), all, []);
      const says = [SAYS.ios[config.ios], SAYS.android[config.android], ...(config.note ? [NOT_YET[config.note]] : [])].join(" ");
      const faq = browser(site.FAQ, UA[visitor]);
      check("FAQ", faq, all);
      assert.ok(words(faq).includes(says), `FAQ: ${says}`);

      const download = browser(site.Newsletter, UA[visitor]);
      const joinable = config.ios === "beta" && config.android === "soon";
      if (config.android !== "soon") assert.ok(!words(download).includes("Android is coming."), "download: Android has a link, so it is not still coming");
      check("download", download, all, joinable ? [] : note);
      assert.ok(download.includes(joinable ? ">Join the beta</h2>" : ">Get the app</h2>"), "download: heading");
      const lead = config.ios === "beta" ? says.replace(SAYS.ios.beta, BETA) : says;
      if (joinable) assert.ok(download.includes('<a href="mailto:support@blendn.app"'), "download: the address for feedback is a link");
      if (joinable) for (const line of JOIN) assert.ok(words(download).includes(line), `download: ${line}`);
      else assert.ok(download.includes(`>${lead}</p>`), `download, from its first word: ${lead}`);
      assert.equal(QR.test(download), joinable, "download: the code for a computer");
      if (!joinable) for (const line of JOIN) assert.ok(!words(download).includes(line), `download: not "${line}"`);

      // A link from the app: production is one page for everyone, staging offers a phone its own platform only (D-054).
      for (const [name, env] of Object.entries(SITES)) {
        const production = name === "production";
        const own = config.offered.filter((p) => production || visitor === "desktop" || p === (visitor === "iPhone" ? "ios" : "android")).map(link);
        check(`${name} /f`, browser(site.FriendInvite, UA[visitor], production), own);
        for (const page of SHARED) check(`${name} ${page.name}`, await shared(site, page, UA[visitor], env), own);
      }
    });

for (const config of CONFIGS)
  test(`${config.name}: the App Store banner is on every page once the App Store link is set, and on none before`, async () => {
    const site = sites.get(config.name)!;
    const want = config.ios === "store" ? ['name="apple-itunes-app" content="app-id=1234567890"'] : [];
    const banner = (head: string) => head.match(/name="apple-itunes-app"[^>/]*content="[^"]*"/g) ?? [];
    for (const page of site.PAGES) assert.deepEqual(banner(site.pageHead(page)), want, page.path);
    for (const page of SHARED) {
      const html = await shared(site, page, UA.iPhone, SITES.production);
      assert.deepEqual(banner(html.slice(0, html.indexOf("</head>"))), want, page.name);
      assert.equal(html.split("apple-itunes-app").length - 1, want.length, `${page.name}: once, in the head`);
    }
  });

test("every file that offers the app is in the table above", () => {
  const src = join(ROOT, "src");
  const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter(
    (f) => /(?<!\.test|\.d)\.tsx?$/.test(f) && /["'][^"'\s]*\/(GetTheApp|downloads)(\.tsx?)?["']/.test(readFileSync(join(src, f), "utf8")),
  );
  // GetTheApp is the buttons themselves, drawn by the others; pageMeta and sharePage are the heads and the pages behind a link.
  assert.deepEqual(files.sort(), ["components/FAQ.tsx", "components/Footer.tsx", "components/GetTheApp.tsx", "components/Hero.tsx", "components/Navbar.tsx", "components/Newsletter.tsx", "lib/pageMeta.ts", "lib/sharePage.ts", "pages/FriendInvite.tsx"]);
});
