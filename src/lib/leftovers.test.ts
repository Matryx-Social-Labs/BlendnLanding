// node --test src/lib/leftovers.test.ts
// The leftovers `npm run check:dead-code` lets pass. knip never asks why one is allowed, and its --suppress-all
// would allow any new one: here each line needs a reason, and the list never grows.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const LEFTOVERS = 36; // lower it when a line leaves the list, never raise it

test("each leftover has its reason, and there are no more of them than before", () => {
  const list = readFileSync(new URL("../../.knip-suppressions.production.json", import.meta.url), "utf8");
  const files: Record<string, Record<string, { reason?: string }>>[] = Object.values(JSON.parse(list).suppressions);
  const lines = files.flatMap((kinds) => Object.values(kinds)).flatMap((names) => Object.entries(names));
  const silent = lines.filter(([, { reason }]) => !reason?.trim()).map(([name]) => name);
  assert.deepEqual(silent, [], `no reason given for ${silent.join(", ")}`);
  assert.equal(lines.length, LEFTOVERS, `${lines.length} leftovers in the list, LEFTOVERS says ${LEFTOVERS}`);
});
