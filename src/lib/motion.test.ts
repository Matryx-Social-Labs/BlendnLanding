// node --test src/lib/motion.test.ts
// What the site's motion owes a visitor, read from the source. What really moves needs a browser, so it is not tested here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("the empty box in How it works keeps the room of the phone's Replay button, so nothing below moves", () => {
  const source = read("components/HowItWorks.tsx");
  // The phone's own wrapper leaves 1.25rem under it; the button is 44px high, 0.75rem under the phone.
  assert.match(source, /<div className="mb-5">/);
  assert.match(source, /onClick=\{\(\) => replay\(index\)\}\s*className="mt-3 [^"]*\bmin-h-\[44px\]/);
  assert.match(source, /<div className="mb-\[calc\(2rem\+44px\)\] [^"]*aspect-\[426\/898\] lg:hidden" aria-hidden="true" \/>/);
});
