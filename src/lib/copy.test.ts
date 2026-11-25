// node --test src/lib/copy.test.ts
// Gate 11 (seo/02): the site sells nothing 1.0 does not have and never says "match". Reads what a crawler is served:
// each prerendered page's head (vite build) plus its body (the prerender entry), and llms.txt.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "vite";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const PAID = /Blend[’']n\+|Night Pass|matchmaking/i;
const MATCH = /\bmatch(es|ed)?\b/i;
const NEVER_SAY = /\bmeet(ing)? strangers\b|\bsafe\b/i; // "Safety" is fine: it names the section, not a promise
// Legal and policy text (legal Epic SCRUM-1122) and the safety page (seo/11) describe the app in their own words;
// "match" there is theirs to change. Every page is still held to PAID.
const MATCH_HANDED_OFF = ["/privacy", "/terms", "/delete-account", "/community-guidelines", "/safety"];

let dist = "";
let ssr = "";
const served = new Map<string, string>();
before(async () => {
  dist = mkdtempSync(join(tmpdir(), "blendn-copy-"));
  // Inside node_modules: the server bundle imports react and friends, which resolve from there.
  ssr = mkdtempSync(join(ROOT, "node_modules", ".copy-test-ssr-"));
  await build({ root: ROOT, logLevel: "error", build: { outDir: dist, emptyOutDir: true } });
  await build({ root: ROOT, logLevel: "error", build: { ssr: "src/prerender.tsx", outDir: ssr, emptyOutDir: true } });
  const { PRERENDERED, render } = await import(pathToFileURL(join(ssr, "prerender.js")).href);
  for (const page of PRERENDERED) served.set(page.path, readFileSync(join(dist, page.file), "utf8") + (await render(page.path)));
});
after(() => {
  rmSync(dist, { recursive: true, force: true });
  rmSync(ssr, { recursive: true, force: true });
});

/** The words a reader sees: tags gone, entities a crawler would decode. */
const text = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

const llms = readFileSync(join(ROOT, "public/llms.txt"), "utf8");

test("no page and no llms.txt sells Blend'n+ or a Night Pass, or says matchmaking", () => {
  assert.ok(served.size >= 7, `prerendered ${[...served.keys()]}`);
  for (const [path, html] of served) assert.doesNotMatch(text(html), PAID, path);
  assert.doesNotMatch(llms, PAID, "llms.txt");
});

test("the home page, /help and llms.txt say wave, never match, and promise no safety or strangers", () => {
  for (const [path, html] of served) {
    if (MATCH_HANDED_OFF.includes(path)) continue;
    assert.doesNotMatch(text(html), MATCH, path);
    assert.doesNotMatch(text(html), NEVER_SAY, path);
  }
  assert.doesNotMatch(llms, MATCH, "llms.txt");
  assert.doesNotMatch(llms, NEVER_SAY, "llms.txt");
  assert.match(text(served.get("/")!), /\bwave/i);
});

test("the home page leads with the headline and carries the support address", () => {
  const home = served.get("/")!;
  const h1 = home.match(/<h1[\s>][\s\S]*?<\/h1>/)?.[0] ?? "";
  assert.equal(text(h1.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim(), "Meet the people at the event you’re already at.");
  const footer = home.match(/<footer[\s>][\s\S]*?<\/footer>/)?.[0] ?? "";
  assert.match(footer, /href="mailto:support@blendn\.app"/);
});

test("the head has no keywords, language or revisit-after meta", () => {
  for (const [path, html] of served) assert.doesNotMatch(html, /name="(keywords|language|revisit-after)"/, path);
});
