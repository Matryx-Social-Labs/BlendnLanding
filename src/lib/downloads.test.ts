// node --test src/lib/downloads.test.ts
// Gate 11: every store and beta link on the site reads one config file, with a coming-soon state and a beta path.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { comingSoon, downloadLinks, downloadState, platformsAnswer } from "./downloads.ts";
import { appStoreMeta, pageSchema, PAGES } from "./pageMeta.ts";
import { storeLinks } from "./sharePage.ts";

const STORE = "https://apps.apple.com/app/blendn/id1234567890";
const PLAY = "https://play.google.com/store/apps/details?id=com.matryxsociallabs.blendn";
const BETA = "https://testflight.apple.com/join/abc";

test("each platform is in the store, in beta or coming soon, with the label and link for that state", () => {
  assert.deepEqual(downloadState("ios", STORE, BETA), { platform: "ios", state: "store", url: STORE, label: "Download on the App Store" });
  assert.deepEqual(downloadState("android", PLAY, null), { platform: "android", state: "store", url: PLAY, label: "Get it on Google Play" });
  assert.deepEqual(downloadState("ios", null, BETA), { platform: "ios", state: "beta", url: BETA, label: "Join the iOS beta" });
  assert.deepEqual(downloadState("android", null, BETA), { platform: "android", state: "beta", url: BETA, label: "Join the Android beta" });
  assert.deepEqual(downloadState("ios", null, null), { platform: "ios", state: "soon", url: null, label: "Coming soon to the App Store" });
  assert.deepEqual(downloadState("android", null, null), { platform: "android", state: "soon", url: null, label: "Coming soon to Google Play" });
});

test("today ships with no store link: the iOS beta is the one link, both stores are coming soon", () => {
  assert.deepEqual(downloadLinks().map(({ state, label }) => [state, label]), [["beta", "Join the iOS beta"]]);
  assert.match(downloadLinks()[0].url ?? "", /^https:\/\/testflight\.apple\.com\/join\//);
  assert.equal(comingSoon(), "Coming soon to the App Store and Google Play");
  assert.equal(
    platformsAnswer(),
    "On iPhone, the beta is open now on TestFlight, Apple’s app for testing new apps. The Android app is coming soon. Blend’n is not in the App Store or Google Play yet."
  );
});

test("a store link comes first, hides that platform's beta and leaves the other platform alone", () => {
  const live = [downloadState("ios", null, BETA), downloadState("android", PLAY, BETA)];
  assert.deepEqual(downloadLinks(live).map((d) => d.label), ["Get it on Google Play", "Join the iOS beta"]);
  assert.equal(comingSoon(live), "Coming soon to the App Store");
  const both = [downloadState("ios", STORE, BETA), downloadState("android", PLAY, null)];
  assert.equal(comingSoon(both), null);
  assert.equal(platformsAnswer(both), "On iPhone, get Blend’n from the App Store. On Android, get it from Google Play.");
});

test("the App Store banner and the app's download link exist only once the App Store link is set", () => {
  assert.equal(appStoreMeta(), null);
  assert.equal(appStoreMeta(downloadState("ios", STORE, null)), '<meta name="apple-itunes-app" content="app-id=1234567890" />');
  assert.ok(!("downloadUrl" in (pageSchema(PAGES.find((p) => p.path === "/")!) ?? {})));
});

test("share pages offer the iOS beta and say both stores are coming soon", () => {
  const html = storeLinks();
  assert.ok(html.includes("Don&#39;t have it yet? Join the iOS beta"));
  assert.ok(html.includes("Coming soon to the App Store and Google Play"));
  assert.ok(!html.includes("Android beta"));
});

test("no call site reads the raw URLs: every link goes through downloadState", () => {
  const src = fileURLToPath(new URL("..", import.meta.url));
  const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/downloads(\.test)?\.ts$/.test(f));
  const raw = /\b(IOS|ANDROID)_(BETA|STORE)_URL\b|betaLinks\.ts|@\/lib\/betaLinks|testflight\.apple\.com/;
  assert.deepEqual(files.filter((f) => raw.test(readFileSync(join(src, f), "utf8"))), []);
});
