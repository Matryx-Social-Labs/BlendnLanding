// node --test src/lib/motion.test.ts
// What the site's motion owes a visitor, read from the source. What really moves needs a browser, so it is not tested here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("the empty box in How it works keeps the room of the phone's Replay button, so nothing below moves", () => {
  const source = read("components/HowItWorks.tsx");
  // The phone's own wrapper leaves 1.25rem under it; the button is 44px high, 0.75rem under the phone.
  assert.match(source, /<div className="mb-5">/);
  assert.match(source, /onClick=\{\(\) => replay\(index\)\}\s*className="mt-3 [^"]*\bmin-h-\[44px\]/);
  assert.match(source, /<div className="mb-\[calc\(2rem\+44px\)\] [^"]*aspect-\[426\/898\] lg:hidden" aria-hidden="true" \/>/);
});

const css = read("index.css").replace(/\/\*[\s\S]*?\*\//g, "");
/** Every rule the stylesheet keeps for reduced motion. */
const reduced = [...css.matchAll(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/g)].map((m) => m[1]).join("\n");

test("reduced motion: no animation or transition takes time or waits, whatever it is on", () => {
  const all = reduced.match(/\*,\s*::before,\s*::after \{([^}]*)\}/)?.[1] ?? "";
  for (const time of ["animation-duration", "animation-delay", "transition-duration", "transition-delay"])
    assert.match(all, new RegExp(`${time}: 0s !important;`));
});

test("reduced motion: the page jumps, and no code asks for a smooth scroll on its own", () => {
  assert.match(reduced, /html \{\s*scroll-behavior: auto;/);
  for (const file of readdirSync(new URL("..", import.meta.url), { recursive: true, encoding: "utf8" }))
    if (file.endsWith(".tsx")) assert.doesNotMatch(read(file), /behavior: ["']smooth["']/, file);
});

test("reduced motion: titles and feature cards do not wait to be scrolled to", () => {
  assert.match(reduced, /\.animate-on-scroll,\s*\.fade-in-element \{\s*opacity: 1;/);
  assert.match(read("components/Features.tsx"), /group relative opacity-0[\s\S]*?motion-reduce:opacity-100/);
});
