// node --test src/lib/markdown.test.ts   (Node 22.18+ runs TypeScript directly)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "react-markdown";
import { PLACEHOLDER, parseDoc, REMARK_PLUGINS } from "./markdown.ts";

const PAGES = ["privacy", "community-guidelines", "delete-account", "child-safety"];
const source = (page: string) => readFileSync(new URL(`../content/${page}.md`, import.meta.url), "utf8");
const render = (markdown: string) => renderToStaticMarkup(createElement(Markdown, { remarkPlugins: REMARK_PLUGINS }, markdown));

for (const page of PAGES) {
  test(`${page}: unresolved placeholders are listed, and each renders as a highlight`, (t) => {
    const placeholders = source(page).match(PLACEHOLDER) ?? [];
    // Listed, not failed: the owner still has these to fill in.
    t.diagnostic(`${page}: ${placeholders.length} unresolved placeholder(s)`);
    for (const placeholder of placeholders) t.diagnostic(`  ${placeholder}`);

    const html = render(parseDoc(source(page)).body);
    const highlighted = html.match(/<mark class="[^"]*bg-yellow-200[^"]*">\[\[[^\]]+\]\]<\/mark>/g) ?? [];
    assert.equal(highlighted.length, placeholders.length);
  });

  test(`${page}: title and date come off the top, and every #link lands on a heading`, () => {
    const { title, body } = parseDoc(source(page));
    assert.ok(title.length > 0);
    assert.doesNotMatch(body, /^# |^Last updated:/m);
    const html = render(body);
    const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
    for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(target), `#${target} matches no heading`);
  });
}

test("an address written without its https:// links to the https page, and one with … in it is an example, not a link", () => {
  assert.equal(render("On www.blendn.app/help."), '<p>On <a href="https://www.blendn.app/help">www.blendn.app/help</a>.</p>');
  assert.equal(render("Invites (www.blendn.app/f/…) open the app."), "<p>Invites (www.blendn.app/f/…) open the app.</p>");
  for (const page of PAGES) assert.doesNotMatch(render(parseDoc(source(page)).body), /href="http:|%E2%80%A6/, page);
});

test("#location is the Location section, not the Location table under What we collect", () => {
  const html = render(parseDoc(source("privacy")).body);
  assert.match(html, /<h2 id="location">Location<\/h2>/);
  assert.match(html, /<h3 id="location-1">Location<\/h3>/);
});
