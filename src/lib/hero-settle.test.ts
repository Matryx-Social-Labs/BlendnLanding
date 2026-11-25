// node --test src/lib/hero-settle.test.ts
//
// The hero photo is the home page's LCP element. Chrome does not count an element at opacity 0
// as painted, so a fade-in from 0 holds LCP back until the fade runs (4.1 s on mobile, 2026-11-25).
// The photo settles in by scale alone and is visible from the first frame.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../index.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

test("the hero photo's settle starts visible: its first keyframe sets no opacity", () => {
  const from = css.match(/@keyframes hero-settle\s*\{\s*(?:from|0%)\s*\{([^}]*)\}/);
  assert.ok(from, "the hero-settle keyframes start with from or 0%");
  assert.doesNotMatch(from[1], /opacity/);
});

test("the hero photo's wrapper sets no opacity of its own", () => {
  const rules = [...css.matchAll(/\.hero-photo-settle[^{]*\{([^}]*)\}/g)].map((m) => m[1]);
  assert.ok(rules.length, "the .hero-photo-settle rule exists");
  for (const rule of rules) assert.doesNotMatch(rule, /opacity/);
});
