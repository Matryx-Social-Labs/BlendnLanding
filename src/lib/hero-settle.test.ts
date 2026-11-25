// node --test src/lib/hero-settle.test.ts
//
// The hero photo is the home page's LCP element. Chrome does not count an element at opacity 0
// as painted, so a fade-in from 0 holds LCP back until the fade runs (4.1 s on mobile, 2026-11-25).
// The photo settles in by scale alone and is visible from the first frame.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");

test("the hero photo's settle starts visible: its `from` keyframe sets no opacity", () => {
  const from = css.match(/@keyframes hero-settle\s*\{\s*from\s*\{([^}]*)\}/);
  assert.ok(from, "the hero-settle keyframes exist");
  assert.doesNotMatch(from[1], /opacity/);
});
