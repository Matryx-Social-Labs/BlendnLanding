// node --test src/lib/analytics.test.ts   (Node 22.18+ runs TypeScript directly)
import { test } from "node:test";
import assert from "node:assert/strict";
import { redactInviteToken } from "./analytics.ts";

test("an invite page view reaches analytics as the route, never the token", () => {
  const event = redactInviteToken({ type: "pageview", url: "https://www.blendn.app/f/AbCdEfGhIjKlMnOpQrStU_?utm=x#top" });
  assert.deepEqual(event, { type: "pageview", url: "https://www.blendn.app/f/:token" });
});

test("custom events on an invite page are redacted too", () => {
  assert.equal(redactInviteToken({ type: "event", url: "https://www.blendn.app/f/abc/more" }).url, "https://www.blendn.app/f/:token/more");
});

test("every other page passes through untouched", () => {
  for (const url of ["https://www.blendn.app/", "https://www.blendn.app/#faq", "https://www.blendn.app/privacy", "https://www.blendn.app/faq/f/x"]) {
    assert.equal(redactInviteToken({ type: "pageview", url }).url, url);
  }
});
