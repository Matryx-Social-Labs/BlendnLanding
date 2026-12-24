// node --test src/lib/pointer.test.ts
// The pointer is the visitor's own: its size, its colour, and the hand or the text bar that says what is under it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const SRC = new URL("../", import.meta.url);

test("no page hides the system's pointer", () => {
  for (const file of readdirSync(SRC, { recursive: true, encoding: "utf8" }))
    if (/\.(tsx|css)$/.test(file)) assert.doesNotMatch(readFileSync(new URL(file, SRC), "utf8"), /cursor(?:-none|\s*[:=]\s*["']?none)\b/, file);
});
