// node --test src/lib/hero-settle.test.ts
//
// The hero photo is the home page's LCP element. Chrome does not count an element at opacity 0
// as painted, so a fade-in from 0 holds LCP back until the fade runs (4.1 s on mobile, 2026-11-25).
// The photo settles in by scale alone and is visible from the first frame.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { PAGES, pageHead } from "./pageMeta.ts";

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

// After the photo stopped fading, the LCP element became #hero's CSS background (4.07 s on mobile,
// 2026-11-26): its preload ran at Low priority and the file was 251 KB of soft gradient.
const background = readFileSync(new URL("../components/Hero.tsx", import.meta.url), "utf8").match(/backgroundImage: 'url\("([^"]+)"\)'/)?.[1];

test("the home page preloads the hero's CSS background, at high priority", () => {
  assert.ok(background, "Hero.tsx sets a backgroundImage url");
  const home = PAGES.find((page) => page.path === "/");
  assert.ok(home, "PAGES has the home page");
  assert.ok(pageHead(home).includes(`<link rel="preload" as="image" href="${background}" fetchpriority="high" />`));
});

test("the hero background stays under 80 KB", () => {
  const bytes = statSync(new URL(`../../public${background}`, import.meta.url)).size;
  assert.ok(bytes <= 80 * 1024, `public${background} is ${bytes} bytes`);
});

// #top (src/pages/Index.tsx) wraps the whole home page, background included: a fade from 0 there holds
// LCP the same way (render delay 0.9-1.9 s on the PR #33 preview).
test("the page wrapper's fade-in starts visible: its first keyframe sets no opacity", () => {
  const from = css.match(/@keyframes app-fade-in\s*\{\s*(?:from|0%)\s*\{([^}]*)\}/);
  assert.ok(from, "the app-fade-in keyframes start with from or 0%");
  assert.doesNotMatch(from[1], /opacity/);
});
