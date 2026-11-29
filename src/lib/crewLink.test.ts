// node --test src/lib/crewLink.test.ts   (Node 22.18+ runs TypeScript directly)
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { handle } from "../../api/crew.ts";
import { isCrewToken, lookupCrew, parseCrew } from "./crewLink.ts";
import { downloadLinks } from "./downloads.ts";

const TOKEN = "AbCdEfGhIjKlMnOpQrStU_";
const ENV = { SHARE_API_ORIGIN: "https://api.example.com" };
const CREW = { name: "Nebula", emblemSeed: "915144f67a81cebb", size: 4, invitedBy: { name: "Arjun", photoUrl: "https://t3.example.com/users/x.jpg" } };
const DEAD = { success: false, error: "This invite link doesn’t work any more", errorCode: "NOT_FOUND", reasonCode: "INVITE_UNAVAILABLE" };

type Seen = { url: string; headers: Record<string, string>; redirect?: string };
function api(status: number, body: unknown, seen: Seen[] = []): typeof fetch {
  return (async (url: string, init: RequestInit) => {
    seen.push({ url, headers: init.headers as Record<string, string>, redirect: init.redirect });
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  }) as typeof fetch;
}
const page = async (fetcher: typeof fetch, token = TOKEN) => {
  const res = await handle(new Request(`https://www.blendn.app/api/crew?token=${encodeURIComponent(token)}`), ENV as unknown as NodeJS.ProcessEnv, fetcher);
  return { res, html: await res.text() };
};
const ok = (crew: object) => api(200, { success: true, data: { ...CREW, ...crew } });

test("a token is the app's: 22 of letters, digits, _ and -; anything else is never sent to the API", async () => {
  assert.ok(isCrewToken(TOKEN));
  for (const bad of ["", "abc", `${TOKEN}x`, "../../../../users/me/a1", "AbCdEfGhIjKlMnOpQrSt%2", null, undefined]) {
    assert.equal(isCrewToken(bad), false, String(bad));
    const seen: Seen[] = [];
    assert.deepEqual(await lookupCrew(String(bad), ENV, null, api(200, {}, seen)), { status: "unavailable" });
    assert.equal(seen.length, 0);
  }
});

test("the preview is read from the API's own origin, following no redirect", async () => {
  const seen: Seen[] = [];
  assert.equal((await lookupCrew(TOKEN, ENV, "203.0.113.9", api(200, { success: true, data: CREW }, seen))).status, "available");
  assert.equal(seen[0].url, `https://api.example.com/api/mobile/crews/links/${TOKEN}/preview`);
  assert.equal(seen[0].redirect, "error");
  // The visitor's address goes only with the proxy secret.
  assert.deepEqual(Object.keys(seen[0].headers), ["accept"]);
  await lookupCrew(TOKEN, { ...ENV, SHARE_PROXY_SECRET: "s" }, "203.0.113.9", api(200, { success: true, data: CREW }, seen));
  assert.deepEqual(seen[1].headers, { accept: "application/json", "x-share-proxy": "s", "x-share-client": "203.0.113.9" });
});

test("only the API's INVITE_UNAVAILABLE is a dead link; every other failure says nothing about the link", async () => {
  assert.equal((await lookupCrew(TOKEN, ENV, null, api(404, DEAD))).status, "unavailable");
  // An API without the route (prod before the promotion), a maintenance page, a rate limit, a bad body.
  for (const [status, body] of [[404, "<!DOCTYPE html>"], [404, { success: false, errorCode: "NOT_FOUND" }], [429, {}], [500, {}], [503, "x"], [200, "x"], [200, {}], [200, { success: true, data: { ...CREW, name: "" } }]] as const)
    assert.equal((await lookupCrew(TOKEN, ENV, null, api(status, body))).status, "error", `${status} ${JSON.stringify(body)}`);
  assert.equal((await lookupCrew(TOKEN, ENV, null, (async () => { throw new Error("down"); }) as unknown as typeof fetch)).status, "error");
  assert.equal((await lookupCrew(TOKEN, {}, null, api(200, {}))).status, "error");
});

test("the crew keeps what the page shows and nothing else: never the photo", () => {
  assert.deepEqual(parseCrew({ success: true, data: { ...CREW, crewId: "c", bio: "hi", members: ["x"] } }), { name: "Nebula", emblemSeed: CREW.emblemSeed, size: 4, invitedBy: "Arjun" });
  for (const bad of [{ emblemSeed: '"><script>' }, { size: 0 }, { size: "4" }, { invitedBy: null }, { invitedBy: { name: " " } }, { name: 3 }])
    assert.equal(parseCrew({ success: true, data: { ...CREW, ...bad } }), null, JSON.stringify(bad));
});

test("a live link: who asked, the crew, its size, what joining does, and one way in", async () => {
  const { res, html } = await page(ok({}));
  assert.equal(res.status, 200);
  for (const text of ["Arjun asked you in", ">Nebula</h1>", "Crew of 4", "You&#39;ll see who&#39;s in it once you join. Joining also makes you and Arjun friends.", "Crew links work once and expire after 7 days.", downloadLinks()[0].label]) assert.ok(html.includes(text), text);
  // The download link is the one filled button; the app link is second (seo/10a).
  assert.ok(html.includes(`<a class="primary" href="${downloadLinks()[0].url}"`));
  assert.equal(html.match(/class="primary"/g)?.length, 1);
  assert.ok(html.includes(`<a class="secondary" href="blendn://c/${TOKEN}">Already have Blend&#39;n? Open it</a>`));
  assert.match(html, /<svg [^>]*width="120"/);
  assert.ok(!html.includes("users/x.jpg"));
  assert.ok(!/<script/.test(html));
  assert.ok(!/organiser|Blend&#39;n\+|Plus/.test(html));
});

test("a dead link, and a path the app never mints: the one sentence, and no way back into it", async () => {
  for (const { html, res } of [await page(api(404, DEAD)), await page(ok({}), "nope")]) {
    assert.equal(res.status, 200);
    assert.ok(html.includes("This invite link doesn&#39;t work any more"));
    assert.ok(html.includes("Ask the person who sent it for a new one."));
    assert.ok(!html.includes("blendn://"));
    assert.ok(html.includes(`<a class="primary" href="${downloadLinks()[0].url}" target="_blank" rel="noopener noreferrer">${downloadLinks()[0].label}</a>`));
    assert.ok(!html.includes("Installed Blend&#39;n?"), "no line about reopening a link that is dead");
  }
});

test("when our side fails the page is still an invite, and still opens this link", async () => {
  const { html } = await page(api(500, {}));
  assert.ok(html.includes("You&#39;ve been asked into a crew"));
  assert.ok(html.includes(`href="blendn://c/${TOKEN}"`));
  assert.ok(!html.includes("doesn&#39;t work"));
});

test("the link preview is the same for every link: no crew, no person, no token, no URL", async () => {
  const heads = [await page(ok({})), await page(api(404, DEAD)), await page(api(500, {}))].map(({ html }) => html.slice(0, html.indexOf("<style>")));
  assert.equal(new Set(heads).size, 1);
  assert.match(heads[0], /og:title" content="You&#39;ve been asked into a crew on Blend&#39;n"/);
  assert.match(heads[0], /name="robots" content="noindex, nofollow"/);
  assert.doesNotMatch(heads[0], /Nebula|Arjun|canonical|og:url/);
  assert.ok(!heads[0].includes(TOKEN));
  const image = heads[0].match(/og:image" content="https:\/\/www\.blendn\.app\/(og\/[^"]+)"/)?.[1];
  assert.ok(image && existsSync(new URL(`../../public/${image}`, import.meta.url)), image);
});

test("a link page is kept by nobody: not a cache, a search engine, or the next site's Referer", async () => {
  for (const fetcher of [ok({}), api(404, DEAD), api(500, {})]) {
    const { headers } = (await page(fetcher)).res;
    assert.equal(headers.get("cache-control"), "private, no-store");
    assert.equal(headers.get("x-robots-tag"), "noindex");
    assert.equal(headers.get("referrer-policy"), "no-referrer");
  }
});

test("a crew's or a person's name cannot break out of the page", async () => {
  const { html } = await page(ok({ name: '<img src=x onerror="a">', invitedBy: { name: "</main><b>" } }));
  assert.ok(!html.includes("<img src=x") && !html.includes("</main><b>"));
  assert.ok(html.includes("&lt;img src=x"));
});

test("a name that starts outside the basic plane or with a combining mark keeps a whole first character", async () => {
  for (const [name, initial] of [["𝒜da", "𝒜"], ["élodie", "É"], ["அருண்", "அ"], ["👩‍🚀 Zoe", "👩‍🚀"]] as const) {
    const { html } = await page(ok({ invitedBy: { name } }));
    assert.ok(html.includes(`aria-hidden="true">${initial}</span>`), name);
  }
});
