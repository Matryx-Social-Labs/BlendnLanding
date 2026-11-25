// node --test src/lib/crewEmblem.test.ts   (Node 22.18+ runs TypeScript directly)
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { crewEmblem } from "./crewEmblem.ts";

const seedOf = (i: number) => createHash("md5").update(`crew${i}`).digest("hex").slice(0, 16);
const SEEDS = Array.from({ length: 200 }, (_, i) => seedOf(i));
const SCENES = ["cheer", "dance", "clink", "highfive", "wave", "sleepy"];

// The app's own check (blendn __tests__/dsCrewEmblem.test.tsx): this hash came from the design's renderer, not from this file.
test("the emblem is the app's, byte for byte: 1,800 stills and scene frames", () => {
  const draw = crewEmblem as (seed: string, size: number, id: string, opts?: object) => string;
  const h = createHash("sha256");
  const add = (key: string, svg: string) => h.update(`${key}\n${svg}\n`);
  for (const s of SEEDS) for (const size of [24, 40, 120]) add(`${s}@${size}`, draw(s, size, "h0"));
  for (const s of SEEDS.slice(0, 20))
    for (const scene of SCENES)
      for (const t of [0.1, 0.25, 0.5, 0.75, 0.9]) for (const size of [40, 120]) add(`${s}@${size}:${scene}:${t}`, draw(s, size, "h0", { scene, t }));
  assert.equal(h.digest("hex"), "b164525822d145518dfab4a4c12c0c7d7a021426280df065246f90f8a0d3b3fe");
});
