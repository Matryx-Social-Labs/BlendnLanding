// node --test src/lib/terms.test.ts
// src/content/terms.html is rendered as HTML, so it must hold nothing that runs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const html = readFileSync(fileURLToPath(new URL("../content/terms.html", import.meta.url)), "utf8");

test("the terms hold no script, handler, embed or javascript: URL", () => {
  assert.doesNotMatch(html, /<\s*(script|style|iframe|object|embed|form|link|meta|base|svg|img)\b/i);
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i);
  assert.doesNotMatch(html, /(javascript|vbscript|data)\s*:/i);
  assert.doesNotMatch(html, /\sstyle\s*=/i);
});

test("every link is https, mailto or an in-page anchor", () => {
  const hrefs = [...html.matchAll(/href="([^"]*)"/g)].map((match) => match[1]);
  assert.ok(hrefs.length > 0);
  for (const href of hrefs) assert.match(href, /^(https:\/\/|mailto:|#)/, href);
});

test("no link's text is only an address: read on its own, it says where the link goes", () => {
  const texts = [...html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map((match) => match[1].replace(/<[^>]*>/g, "").trim());
  assert.deepEqual(texts.filter((text) => /^https?:\S+$/.test(text)), []);
});

test("the address is spelled correctly", () => {
  assert.doesNotMatch(html, /kithore/i);
  assert.match(html, /Kittur Rani Chennamma Road/);
});

test("every in-page link has its anchor", () => {
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));
  for (const [, anchor] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(anchor), `#${anchor}`);
});

test("disputes go to arbitration in Bengaluru under Indian law, with no Belgian forum left", () => {
  assert.match(html, /Arbitration and Conciliation Act, 1996 \(India\)/);
  assert.match(html, /seat and venue of arbitration shall be Bengaluru, Karnataka, India/);
  assert.match(html, /courts at Bengaluru, Karnataka shall have exclusive jurisdiction/);
  assert.doesNotMatch(html, /Belgi|Brussels|ICAC|European Arbitration/);
});
