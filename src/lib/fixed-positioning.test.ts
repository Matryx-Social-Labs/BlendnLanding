// node --test src/lib/fixed-positioning.test.ts
//
// #top (src/pages/Index.tsx) wraps the whole page, and the header and the
// mobile menu inside it are position: fixed. A transform left on #top, even the
// identity, or `will-change: transform`, makes it their containing block: once
// you scrolled, the header and its menu button scrolled away with the page.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");
const rules = [...css.matchAll(/\.app-fade-in\s*\{([^}]*)\}/g)].map((m) => m[1]);

test("the page fade-in lets go of its transform when it ends", () => {
  const animated = rules.find((r) => /animation:\s*app-fade-in/.test(r));
  assert.ok(animated, "the app-fade-in animation is applied");
  // `forwards` / `both` hold the last keyframe, an identity transform.
  assert.doesNotMatch(animated, /\b(forwards|both)\b/);
});

test("the page wrapper never promises a transform", () => {
  for (const rule of rules) assert.doesNotMatch(rule, /will-change:[^;]*transform/);
});
