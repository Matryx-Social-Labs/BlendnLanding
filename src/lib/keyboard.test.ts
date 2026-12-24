// node --test src/lib/keyboard.test.ts
// What the site's shared header, footer and page layout owe a keyboard and a screen reader, read from each prerendered page.
// Where focus goes when a menu opens or a page changes needs a browser, so it is not tested here.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "vite";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
let ssr = "";
const pages = new Map<string, string>();
let invite = "";
before(async () => {
  // Inside node_modules: the server bundle imports react and friends, which resolve from there.
  ssr = mkdtempSync(join(ROOT, "node_modules", ".keyboard-test-ssr-"));
  await build({ root: ROOT, logLevel: "error", build: { ssr: "src/prerender.tsx", outDir: ssr, emptyOutDir: true } });
  const { PRERENDERED, render } = await import(pathToFileURL(join(ssr, "prerender.js")).href);
  for (const { path } of PRERENDERED) pages.set(path, await render(path));
  invite = await render("/f/AbCdEfGhIjKlMnOpQrStU_"); // drawn in the browser only, so it is not one of `pages`
  assert.ok(pages.has("/") && pages.has("/privacy"), "the pages are rendered");
});
after(() => rmSync(ssr, { recursive: true, force: true }));

test("no link or button hides the browser's focus ring without drawing its own", () => {
  for (const [path, html] of pages)
    for (const [tag, classes] of html.matchAll(/<(?:a|button)\b[^>]*? class="([^"]*)"[^>]*>/g))
      if (/outline-none/.test(classes)) assert.match(classes, /focus(?:-visible)?:ring-(?:\d|\[)/, `${path}: ${tag}`);
});

test("a policy page's title can be given the focus, so a page change can start there", () => {
  for (const [path, html] of pages) if (path !== "/") assert.match(html, /<h1 tabindex="-1"/, path);
});

test("the phone menu is not inside the header, whose blur would hold it to the header's own height", () => {
  for (const [path, html] of pages) {
    assert.match(html, /id="mobile-menu"/, path);
    assert.doesNotMatch(html.match(/<header[\s>][\s\S]*?<\/header>/)?.[0] ?? "", /id="mobile-menu"/, path);
  }
});

test("the home page's skip link leads to something that can take the focus", () => {
  const main = pages.get("/")!.match(/<main\b[^>]*>/)?.[0] ?? "";
  assert.match(main, /id="main"/);
  assert.match(main, /tabindex="-1"/);
});

test("every page has the one #main its skip link leads to, a friend invite's too", () => {
  for (const [path, html] of [...pages, ["/f/:token", invite]]) assert.equal(html.match(/<main\b[^>]* id="main"/g)?.length, 1, path);
});

test("the phone menu is a dialog named Menu", () => {
  for (const [path, html] of pages) {
    const menu = html.match(/<[a-z]+\b[^>]*id="mobile-menu"[^>]*>/)?.[0] ?? "";
    assert.match(menu, /role="dialog"/, path);
    assert.match(menu, /aria-label="Menu"/, path);
  }
});

test("a long address on a policy page wraps instead of widening the page", () => {
  for (const [path, html] of pages) if (path !== "/") assert.match(html, /<div class="prose [^"]*\bbreak-words\b/, path);
});

test("the footer's long handles wrap on a phone only, so large text widens no page there", () => {
  for (const [path, html] of pages) {
    const handles = [...html.matchAll(/<span class="([^"]*)">@[\w.]+<\/span>/g)];
    assert.equal(handles.length, 2, path);
    for (const [, classes] of handles) assert.match(classes, /(^| )max-md:\[overflow-wrap:anywhere\]( |$)/, path);
  }
});

test("the company's name in the footer stays on one row", () => {
  for (const [path, html] of pages) {
    const links = html.match(/<a\b[^>]*href="https:\/\/www\.matrixsociallabs\.com\/"[^>]*>/g) ?? [];
    assert.equal(links.length, 1, path);
    assert.match(links[0], /[" ]whitespace-nowrap[" ]/, path);
  }
});

test("a footer link under the pointer still reads at 4.5 to 1", () => {
  const PAGE = "#FAF7F4"; // --background in src/index.css, 24 38% 97%
  const palette = readFileSync(join(ROOT, "tailwind.config.ts"), "utf8").match(/pulse: \{[^}]*\}/)?.[0] ?? "";
  const luminance = (hex: string) =>
    [0.2126, 0.7152, 0.0722].reduce((sum, share, i) => {
      const c = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
      return sum + share * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    }, 0);
  const footer = pages.get("/")!.match(/<footer[\s>][\s\S]*?<\/footer>/)?.[0] ?? "";
  const colours = new Set([...footer.matchAll(/hover:text-([^\s"]+)/g)].map((m) => m[1]));
  assert.ok(colours.size > 0, "the footer's links change colour under the pointer");
  for (const colour of colours) {
    const hex = colour.match(/^\[(#[0-9A-Fa-f]{6})\]$/)?.[1] ?? palette.match(new RegExp(`"${colour.replace("pulse-", "")}": "(#[0-9a-f]{6})"`))?.[1];
    assert.ok(hex, `${colour} is a pulse step or a hex`);
    const ratio = (luminance(PAGE) + 0.05) / (luminance(hex) + 0.05);
    assert.ok(ratio >= 4.5, `${colour} ${hex} is ${ratio.toFixed(2)} to 1`);
  }
});
