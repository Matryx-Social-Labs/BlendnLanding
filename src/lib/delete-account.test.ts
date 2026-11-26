// node --test src/lib/delete-account.test.ts
// Play Data safety gives /delete-account as the deletion URL: the page must name the app and the developer as the store listing does.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const page = readFileSync(fileURLToPath(new URL("../content/delete-account.md", import.meta.url)), "utf8");

// Client docs/STORE-LISTING.md on dev, "Name" (ios-name) and "App name" (play-title). The apostrophe is ’, not '.
const LISTING_TITLE = "Blend’n: Meet People at Events";
// Client docs/STORE-LISTING.md on dev, "Developer name": "Developer name, both stores".
const LISTING_DEVELOPER = "Matryx Social Labs Private Limited";

test("the app line is the store listing's title", () => {
  assert.match(page, new RegExp(`^- \\*\\*App:\\*\\* ${LISTING_TITLE}$`, "m"));
});

test("the developer line is the store listing's developer name", () => {
  assert.match(page, new RegExp(`^- \\*\\*Developer:\\*\\* ${LISTING_DEVELOPER}$`, "m"));
});

test("the in-app steps name no Danger zone, which the app no longer has", () => {
  assert.doesNotMatch(page, /Danger zone/i);
});
