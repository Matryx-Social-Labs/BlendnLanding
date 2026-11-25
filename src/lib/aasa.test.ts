// node --test src/lib/aasa.test.ts   (Node 22.18+ runs TypeScript directly)
//
// The apple-app-site-association file decides which www.blendn.app paths iOS
// hands to the app instead of Safari. A typo in it is silent: the file still
// serves 200 JSON and the links simply open the browser. Apple's CDN also
// caches it, so a bad one lingers. This parses the real file.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const APP_ID = "S4PDH4SY2R.com.matryxsociallabs.blendn";
const aasa = JSON.parse(readFileSync(new URL("../../public/.well-known/apple-app-site-association", import.meta.url), "utf8"));

test("one applinks entry, for the Blend'n app id", () => {
  assert.equal(aasa.applinks.details.length, 1);
  assert.deepEqual(aasa.applinks.details[0].appIDs, [APP_ID]);
});

test("the app opens friend and crew invites, the organiser's event QR, and event and venue share links", () => {
  const paths = aasa.applinks.details[0].components.map((c: { "/": string }) => c["/"]);
  assert.deepEqual(paths.toSorted(), ["/c/*", "/e/*", "/event/*", "/f/*", "/v/*"]);
});

test("every component is a path pattern with nothing else that Apple would act on", () => {
  for (const component of aasa.applinks.details[0].components) {
    assert.match(component["/"], /^\/[a-z]+\/\*$/, JSON.stringify(component));
    // `exclude`, `?` and `#` change what a component matches; none is wanted here.
    assert.deepEqual(Object.keys(component).filter((k) => k !== "/" && k !== "comment"), [], JSON.stringify(component));
  }
});

test("no legacy applinks keys, which a modern iOS ignores in favour of the above", () => {
  assert.deepEqual(Object.keys(aasa), ["applinks"]);
  assert.deepEqual(Object.keys(aasa.applinks), ["details"]);
});

test("vercel.json still serves the file as JSON, so Apple's validator reads it", () => {
  const vercel = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8"));
  const route = vercel.routes.find((r: { src?: string }) => r.src === "/.well-known/apple-app-site-association");
  assert.equal(route?.headers?.["Content-Type"], "application/json");
});
