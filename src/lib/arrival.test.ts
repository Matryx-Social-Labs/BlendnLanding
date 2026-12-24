// node --test src/lib/arrival.test.ts
// SCRUM-1794: the logo tapped far down /privacy opened the home page just as far down.
// No browser here: the server renderer draws the real page, its effects run at once, and the window is a stand-in that
// keeps where the page asked to be. Where a browser puts a page on back and forward is for a browser to show.
import { after, before, mock, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build, type Plugin } from "esbuild";
import { renderToStaticMarkup } from "react-dom/server";
import { Router } from "react-router-dom";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const React = createRequire(import.meta.url)("react");
const LEFT_AT = 3000;
const SECTION_AT = 5000;
const HEADER = 80;

/** The page itself; the components it is made of draw nothing. */
const pageAlone: Plugin = {
  name: "page-alone",
  setup({ onResolve, onLoad }) {
    onResolve({ filter: /^@\/components\// }, ({ path }) => ({ path, namespace: "nothing" }));
    onLoad({ filter: /.*/, namespace: "nothing" }, () => ({ contents: "export default () => null;" }));
  },
};

let out = "";
let pages: { Home: () => unknown; Policy: () => unknown };
before(async () => {
  out = mkdtempSync(join(ROOT, "node_modules", ".arrival-test-"));
  const outfile = join(out, "pages.mjs");
  const contents = 'export { default as Home } from "./pages/Index"; export { default as Policy } from "./components/DocPage";';
  await build({ stdin: { contents, resolveDir: join(ROOT, "src") }, plugins: [pageAlone], outfile, bundle: true, format: "esm", platform: "node", jsx: "automatic", packages: "external", logLevel: "error" });
  mock.method(React, "useEffect", (effect: () => void) => void effect());
  pages = await import(pathToFileURL(outfile).href);
});
after(() => out && rmSync(out, { recursive: true, force: true }));

/** Where the page asks to be when it is opened from one left 3000 px down. */
const arrive = (page: () => unknown, navigationType: "PUSH" | "POP", hash = "") => {
  const window = { scrollY: LEFT_AT, innerWidth: 1440, location: { hash }, matchMedia: () => ({ matches: false }), scrollTo: ({ top }: { top: number }) => void (window.scrollY = top) };
  const section = { offsetTop: SECTION_AT, scrollIntoView: () => void (window.scrollY = SECTION_AT) };
  const document = { title: "", querySelectorAll: () => [], getElementById: (id: string) => (`#${id}` === hash ? section : null) };
  Object.assign(globalThis, { window, document, IntersectionObserver: class {} });
  renderToStaticMarkup(React.createElement(Router, { location: `/${hash}`, navigationType, navigator: {} }, React.createElement(page, { title: "Privacy policy" })));
  return window.scrollY;
};

test("the home page opened by a link starts at the top; back and forward leave it to the browser", () => {
  assert.equal(arrive(pages.Home, "PUSH"), 0);
  assert.equal(arrive(pages.Home, "POP"), LEFT_AT);
});

test("so does a policy page", () => {
  assert.equal(arrive(pages.Policy, "PUSH"), 0);
  assert.equal(arrive(pages.Policy, "POP"), LEFT_AT);
});

test("an address with a section still lands on the section, by a link of ours or as a new page", () => {
  for (const by of ["PUSH", "POP"] as const) {
    assert.equal(arrive(pages.Home, by, "#faq"), SECTION_AT - HEADER);
    assert.equal(arrive(pages.Policy, by, "#location"), SECTION_AT);
  }
});
