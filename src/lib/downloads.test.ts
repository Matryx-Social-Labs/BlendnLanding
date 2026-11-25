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

test("the shipped config always offers a way in, a store before a beta, and names the stores still to come", () => {
  const all = [downloadState("ios"), downloadState("android")];
  const links = downloadLinks();
  assert.ok(links.length >= 1, "at least one link to the app");
  for (const d of links) assert.match(d.url ?? "", /^https:\/\//, d.label);
  assert.doesNotMatch(links.map((d) => d.state).join(), /beta.*store/);
  assert.equal(comingSoon() === null, all.every((d) => d.state === "store"));
  for (const d of all.filter((d) => d.state !== "store")) assert.ok(platformsAnswer().includes(d.platform === "ios" ? "App Store" : "Google Play"), d.platform);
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
  assert.equal(appStoreMeta(downloadState("ios", null, BETA)), null);
  assert.equal(appStoreMeta(downloadState("ios", STORE, null)), '<meta name="apple-itunes-app" content="app-id=1234567890" />');
  const listed = downloadState("ios").state === "store";
  assert.equal(appStoreMeta() !== null, listed);
  assert.equal("downloadUrl" in (pageSchema(PAGES.find((p) => p.path === "/")!) ?? {}), listed);
});

test("share pages lead with Blend'n's name, offer every download link and say which stores are still to come", () => {
  const html = storeLinks();
  const [first, ...rest] = downloadLinks();
  assert.ok(html.includes(`href="${first.url}" target="_blank" rel="noopener noreferrer">Don&#39;t have Blend&#39;n yet? ${first.label}`));
  for (const d of rest) assert.ok(html.includes(`>${d.label}</a>`), d.label);
  const note = comingSoon();
  if (note) assert.ok(html.includes(note));
  else assert.ok(!html.includes("Coming soon"));
});

test("no call site reads the raw URLs: every link goes through downloadState", () => {
  const src = fileURLToPath(new URL("..", import.meta.url));
  const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/downloads(\.test)?\.ts$/.test(f));
  const raw = /\b(IOS|ANDROID)_(BETA|STORE)_URL\b|betaLinks\.ts|@\/lib\/betaLinks|testflight\.apple\.com|apps\.apple\.com|play\.google\.com/;
  assert.deepEqual(files.filter((f) => raw.test(readFileSync(join(src, f), "utf8"))), []);
});
