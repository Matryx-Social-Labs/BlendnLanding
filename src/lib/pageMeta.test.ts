// node --test src/lib/pageMeta.test.ts   (Node 22.18+ runs TypeScript directly)
// Builds the site into a temporary directory, then reads what a crawler is served for each page.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { DEFAULT_IMAGE, PAGES, SITE } from "./pageMeta.ts";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const MAX_CARD_BYTES = 300 * 1024; // WhatsApp is reported to drop previews above ~300 KB
const TOKEN = "AbCdEfGhIjKlMnOpQrStU_";
const EVENT_ID = "3f1c2b9e-8a4d-4c1e-9b7a-0d2e5f6a7b8c";
const routes: { src?: string; dest?: string; status?: number; handle?: string; continue?: boolean; headers?: Record<string, string> }[] =
  JSON.parse(readFileSync(join(ROOT, "vercel.json"), "utf8")).routes;

let dist = "";
before(async () => {
  dist = mkdtempSync(join(tmpdir(), "blendn-dist-"));
  await build({ root: ROOT, logLevel: "error", build: { outDir: dist, emptyOutDir: true } });
});
after(() => rmSync(dist, { recursive: true, force: true }));

/** The file Vercel serves for a path, following vercel.json's routes in order. */
function served(path: string): string {
  for (const route of routes) {
    if (route.handle === "filesystem") {
      const file = path === "/" ? "index.html" : path.slice(1);
      if (existsSync(join(dist, file)) && statSync(join(dist, file)).isFile()) return file;
    } else if (!route.continue) {
      const match = path.match(new RegExp(route.src!));
      if (match) return route.dest!.slice(1).replace(/\$(\d)/g, (_, i) => match[Number(i)]);
    }
  }
  throw new Error(`no route serves ${path}`);
}

const decode = (text: string) => text.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&amp;/g, "&");

/** Every value of a <meta> by name or property, a <link> by rel, or the <title>. */
function head(html: string, key: string): string[] {
  const pattern =
    key === "title"
      ? /<title>([^<]*)<\/title>/g
      : key === "canonical"
        ? /<link rel="canonical" href="([^"]*)"/g
        : new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)"`, "g");
  return [...html.matchAll(pattern)].map((match) => decode(match[1]));
}

test("every route in src/App.tsx has a page here", () => {
  const app = readFileSync(join(ROOT, "src/App.tsx"), "utf8");
  const appPaths = [...app.matchAll(/<Route path="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(appPaths.sort(), PAGES.map((page) => page.path).sort());
});

for (const page of PAGES) {
  const path = page.path.replace(":token", TOKEN).replace(":id", EVENT_ID).replace("*", "/no-such-page");

  test(`${page.path} is served ${page.file}, with or without a trailing slash`, () => {
    assert.equal(served(path), page.file);
    if (path !== "/") assert.equal(served(`${path}/`), page.file);
  });

  test(`${page.file} carries ${page.path}'s own tags, once each`, () => {
    const html = readFileSync(join(dist, page.file), "utf8");
    const image = `${SITE}/og/${page.image}`;
    const expected: Record<string, string[]> = {
      title: [page.title],
      description: [page.description],
      robots: [page.noindex ? "noindex, nofollow" : "index, follow"],
      canonical: page.url ? [page.url] : [],
      "og:url": page.url ? [page.url] : [],
      "og:site_name": ["Blend’n"],
      "og:title": [page.ogTitle],
      "og:description": [page.ogDescription],
      "og:image": [image],
      "twitter:card": ["summary_large_image"],
      "twitter:title": [page.ogTitle],
      "twitter:description": [page.ogDescription],
      "twitter:image": [image],
    };
    for (const [key, values] of Object.entries(expected)) assert.deepEqual(head(html, key), values, key);
  });
}

test("every page's description fits in a search result (Google cuts it at about 155-160 characters)", () => {
  for (const page of PAGES) assert.ok(page.description.length <= 160, `${page.path}: ${page.description.length} characters`);
});

test("an invite's page names no URL: the token must not reach a crawler", () => {
  const html = readFileSync(join(dist, served(`/f/${TOKEN}`)), "utf8");
  assert.equal(served(`/f/${TOKEN}`), "invite.html");
  assert.doesNotMatch(html, /rel="canonical"|og:url/);
  assert.ok(!html.includes(TOKEN));
});

test("event and venue links go to the share function, never to a static file", () => {
  for (const path of [`/event/${EVENT_ID}`, `/e/${EVENT_ID}`, `/v/${EVENT_ID}`, `/e/${EVENT_ID}/`]) assert.match(served(path), new RegExp(`^api/share\\?kind=(event|venue)&id=${EVENT_ID}$`), path);
  assert.equal(served(`/api/og/event/${EVENT_ID}`), `api/og?kind=event&id=${EVENT_ID}`);
  // A segment the app would never mint still gets the one "isn't available" page, with no id passed on.
  assert.equal(served("/e/not%20an%20id"), "api/share?kind=event");
  assert.equal(served("/v/<script>"), "api/share?kind=venue");
});

test("crew links go to the crew function; a path the app never mints gets the dead-link page, with nothing passed on", () => {
  for (const path of [`/c/${TOKEN}`, `/c/${TOKEN}/`]) assert.equal(served(path), `api/crew?token=${TOKEN}`, path);
  for (const path of ["/c/short", `/c/${TOKEN}x`, "/c/<script>"]) assert.equal(served(path), "api/crew", path);
});

test("the apple-app-site-association route stays first, and the file is still served", () => {
  const [first] = routes;
  assert.equal(first.src, "/.well-known/apple-app-site-association");
  assert.deepEqual(first.headers, { "Content-Type": "application/json" });
  assert.equal(first.continue, true);
  assert.equal(served("/.well-known/apple-app-site-association"), ".well-known/apple-app-site-association");
  // Each path the app opens from www.blendn.app; a page here without its line opens Safari instead.
  const aasa = JSON.parse(readFileSync(join(ROOT, "public/.well-known/apple-app-site-association"), "utf8"));
  const paths = aasa.applinks.details.flatMap((detail: { components: { "/": string }[] }) => detail.components.map((c) => c["/"]));
  assert.deepEqual(paths.sort(), ["/c/*", "/e/*", "/event/*", "/f/*", "/v/*"]);
});

test("every route's file is in the build, and anything else is a real 404: the not-found page, never the home page", () => {
  for (const route of routes.filter((route) => route.dest && !route.dest.startsWith("/api/"))) assert.ok(existsSync(join(dist, route.dest!)), route.dest);
  for (const route of routes.filter((route) => route.dest?.startsWith("/api/"))) assert.ok(existsSync(join(ROOT, `${route.dest!.split("?")[0]}.ts`)), route.dest);
  // A soft 404 (200 with the home page) tells a crawler every typo is a page.
  const last = routes.at(-1)!;
  assert.deepEqual(last, { src: "/.*", status: 404, dest: "/404.html" });
  assert.equal(routes.filter((route) => route.status).length, 1, "only the last route answers 404");
  for (const path of ["/nope", "/privacy-policy", "/llms-full.txt", "/f", "/c", "/c/x/y", "/event", "/e", "/v", "/events/x", "/e/x/y", "/assets"]) assert.equal(served(path), "404.html", path);
  // Files and functions still come first.
  for (const path of ["/llms.txt", "/robots.txt", "/sitemap.xml", "/.well-known/assetlinks.json", "/favicon.ico"]) assert.equal(served(path), path.slice(1), path);
  assert.match(readFileSync(join(dist, "404.html"), "utf8"), /<meta name="robots" content="noindex, nofollow" \/>/);
});

// The waitlist's Supabase project no longer exists; its emails use Resend's own unsubscribe link (emails/README.md).
test("the waitlist unsubscribe pages are gone: no page entry, and each old path is a real 404", () => {
  assert.deepEqual(PAGES.filter((page) => page.path.startsWith("/unsubscribe")), []);
  for (const path of ["/unsubscribe", "/unsubscribe/", "/unsubscribe.html", "/unsubscribe-success", "/unsubscribe-success.html", "/unsubscribe/success"]) assert.equal(served(path), "404.html", path);
});

test("nothing in src, package.json or the lockfile brings Supabase or the Lovable tagger", () => {
  const self = fileURLToPath(import.meta.url);
  const mentions = readdirSync(join(ROOT, "src"), { recursive: true, encoding: "utf8" })
    .map((file) => join("src", file))
    .filter((file) => join(ROOT, file) !== self && statSync(join(ROOT, file)).isFile() && /supabase/i.test(readFileSync(join(ROOT, file), "utf8")));
  assert.deepEqual(mentions, []);
  for (const file of ["package.json", "package-lock.json"]) assert.doesNotMatch(readFileSync(join(ROOT, file), "utf8"), /supabase|lovable-tagger/i, file);
});

test("each page's card is its own, unless the page deliberately shares the default", () => {
  const carded = PAGES.filter((page) => page.card);
  assert.equal(new Set(carded.map((page) => page.image)).size, carded.length);
  for (const page of PAGES.filter((page) => !page.card)) assert.equal(page.image, DEFAULT_IMAGE, page.path);
});

test("every card is a 1200x630 PNG under 300 KB", () => {
  for (const image of new Set(PAGES.map((page) => page.image))) {
    const png = readFileSync(join(ROOT, "public/og", image));
    assert.equal(png.toString("ascii", 1, 4), "PNG", image);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], image);
    assert.ok(png.length <= MAX_CARD_BYTES, `${image} is ${png.length} bytes`);
  }
});

test("the home page's head JSON-LD (the FAQ block comes later, from the prerender) uses only the agreed @ids, names no legal entity, and says iOS (seo/16a)", () => {
  const COMPANY = "https://www.matrixsociallabs.com/#organization"; // the only node with legalName, on matrixsociallabs.com
  const html = readFileSync(join(dist, "index.html"), "utf8");
  const nodes: Record<string, unknown>[] = [];
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") {
      nodes.push(value as Record<string, unknown>);
      Object.values(value).forEach(walk);
    }
  };
  for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) walk(JSON.parse(json));
  const ids = new Set(nodes.map((node) => node["@id"]).filter(Boolean));
  assert.deepEqual([...ids].sort(), [`${SITE}/#app`, `${SITE}/#organization`, `${SITE}/#website`, COMPANY]);
  assert.equal(nodes.find((node) => node["@type"] === "WebSite")?.["@id"], `${SITE}/#website`);
  assert.equal(nodes.find((node) => node["@type"] === "MobileApplication")?.["@id"], `${SITE}/#app`);
  assert.deepEqual(nodes.find((node) => node["@id"] === `${SITE}/#organization` && node.name)?.parentOrganization, { "@id": COMPANY });
  assert.deepEqual(nodes.filter((node) => "legalName" in node), []);
  assert.deepEqual(nodes.filter((node) => "operatingSystem" in node).map((node) => node.operatingSystem), ["iOS"]);
});

test("the app's entry names one price, 0 in rupees, as the page shows no other country's: Canada's goes back in the day Canada opens", () => {
  const html = readFileSync(join(dist, "index.html"), "utf8");
  assert.deepEqual([...html.matchAll(/"price":\s*"([^"]*)",\s*"priceCurrency":\s*"([^"]*)"/g)].map((match) => [match[1], match[2]]), [["0", "INR"]]);
});
