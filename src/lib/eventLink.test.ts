// node --test src/lib/eventLink.test.ts   (Node 22.18+ runs TypeScript directly)
import { test } from "node:test";
import assert from "node:assert/strict";
import { eventAppLink } from "./eventLink.ts";

test("an event id becomes the app's own /event/<id> link", () => {
  assert.equal(eventAppLink("3f1c2b9e-8a4d-4c1e-9b7a-0d2e5f6a7b8c"), "blendn://event/3f1c2b9e-8a4d-4c1e-9b7a-0d2e5f6a7b8c");
  assert.equal(eventAppLink("3F1C2B9E-8A4D-4C1E-9B7A-0D2E5F6A7B8C"), "blendn://event/3F1C2B9E-8A4D-4C1E-9B7A-0D2E5F6A7B8C");
});

test("anything that is not an event id builds no link", () => {
  for (const id of [
    "",
    "sunset-sessions-rooftop-jazz", // a slug: rewritten on every rename, never an address
    "3f1c2b9e-8a4d-4c1e-9b7a-0d2e5f6a7b8", // one short
    "3f1c2b9e-8a4d-4c1e-9b7a-0d2e5f6a7b8c0", // one long
    "3f1c2b9e8a4d4c1e9b7a0d2e5f6a7b8c", // no dashes
    "3f1c2b9e-8a4d-4c1e-9b7a-0d2e5f6a7b8c/../../f/x",
    "3f1c2b9e-8a4d-4c1e-9b7a-0d2e5f6a7b8c?next=evil",
    "3f1c2b9e-8a4d-4c1e-9b7a-0d2e5f6a7b8c\n",
    "javascript:alert(1)",
    "g3f1c2b9-8a4d-4c1e-9b7a-0d2e5f6a7b8c",
  ]) {
    assert.equal(eventAppLink(id), null, JSON.stringify(id));
  }
});
