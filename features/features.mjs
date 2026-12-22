// ENGINE=chromium|webkit PART=scroll|link|walk|wide node features/features.mjs: do the pieces of "Features" show, with motion on,
// on main and on the motion branch, by turns? It reports what it finds and ends green. Nothing is sent anywhere.
import { mkdirSync, writeFileSync } from "node:fs";
import * as playwright from "playwright";
import { fromHere, serve } from "../join/serve.mjs";

const { ENGINE = "chromium", PART = "scroll" } = process.env;
const BUILDS = { main: 8801, motion: 8802 };
mkdirSync("out", { recursive: true });
const servers = await Promise.all(Object.entries(BUILDS).map(([name, port]) => serve(`${process.cwd()}/built/${name}/dist`, port)));
const browser = await playwright[ENGINE].launch(ENGINE === "chromium" ? { channel: "chromium" } : {});

/** isMobile takes no mouse wheel in Safari's engine, so only the fast walk, which is to be as it was, has it. */
async function open(build, width, isMobile) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile, serviceWorkers: "block", reducedMotion: "no-preference" });
  await fromHere(context);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.goto(`http://127.0.0.1:${BUILDS[build]}/`, { waitUntil: "load" });
  await page.waitForTimeout(700); // hydrated
  // Every frame drawn: when, where the page is, and how much of the section is on the screen. An observer looks once a frame.
  await page.evaluate(() => {
    window.drawn = [];
    const section = document.getElementById("features");
    const look = () => {
      const { top, bottom, height } = section.getBoundingClientRect();
      drawn.push([performance.now(), scrollY, Math.max(0, Math.min(bottom, innerHeight) - Math.max(top, 0)) / height]);
      requestAnimationFrame(look);
    };
    look();
  });
  return page;
}
/** Every piece that waits for a scroll, whether it is on the screen, and whether it shows. */
const read = (page) => page.evaluate(() => [...document.querySelectorAll("#features .fade-in-element, #features .group.relative, #safety .animate-on-scroll")].map((e) => {
  const { top, bottom, height } = e.getBoundingClientRect();
  const { opacity, animationName } = getComputedStyle(e);
  return { section: e.closest("#features") ? "Features" : "Safety", words: e.textContent.trim().slice(0, 22), opacity: Number(opacity), animation: animationName, inView: (Math.min(bottom, innerHeight) - Math.max(top, 0)) / height >= 0.1 };
}));
const HEADING = "#features h2", LAST = "#safety figure";
/** A visitor's wheel: about 100 px, a pause, again, until the middle of the piece is in the middle of the screen. */
async function scrollTo(page, selector) {
  await page.mouse.move(12, 400);
  for (let i = 0; i < 250; i++) {
    const below = await page.locator(selector).first().evaluate((e) => { const { top, height } = e.getBoundingClientRect(); return top + height / 2 - innerHeight / 2; });
    if (below <= 0) return;
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(120);
  }
  throw new Error(`${selector} never came to the middle of the screen`);
}
const rest = (page) => page.evaluate(() => new Promise((done) => {
  let last = scrollY, since = performance.now(); const start = since;
  const look = () => { const now = performance.now(); if (scrollY !== last) { last = scrollY; since = now; } now - since > 600 || now - start > 8000 ? done() : requestAnimationFrame(look); };
  look();
}));
const jumpTo = (page, y) => page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
const picture = (page, name) => page.screenshot({ path: `out/${ENGINE}-${name}.png` });

// Each way gives its readings in order; the second is taken after the visitor has gone on through the section and the next one.
const WAYS = {
  async scroll(page, name) {
    await scrollTo(page, HEADING); await page.waitForTimeout(2000);
    const first = await read(page);
    await picture(page, name);
    await scrollTo(page, LAST); await page.waitForTimeout(2000);
    return { "heading mid-screen": first, "after scrolling on": await read(page) };
  },
  async link(page, name) {
    await page.locator("header nav[aria-label=Primary] a", { hasText: "Features" }).tap();
    await page.waitForTimeout(300); await rest(page); await page.waitForTimeout(2000);
    const first = await read(page);
    await picture(page, name);
    await scrollTo(page, LAST); await page.waitForTimeout(2000);
    return { "at rest after the link": first, "after scrolling on": await read(page) };
  },
  async walk(page, name) {
    const high = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y <= high; y += 350) { await jumpTo(page, y); await page.waitForTimeout(160); }
    await page.waitForTimeout(1500); await jumpTo(page, 0); await page.waitForTimeout(1800);
    const first = await read(page);
    // Is what the walk stepped over lost? The visitor comes back to it.
    await page.locator(HEADING).evaluate((e) => scrollTo({ top: scrollY + e.getBoundingClientRect().top - innerHeight / 2, behavior: "instant" }));
    await page.waitForTimeout(2000);
    const second = await read(page);
    await picture(page, name);
    return { "after the walk, back at the top": first, "come back to the heading": second };
  },
};
WAYS.wide = WAYS.scroll;

const turns = PART === "wide" ? [820, 1023].flatMap((width) => Object.keys(BUILDS).map((build) => ({ build, width, i: 1 })))
  : [1, 2, 3, 4, 5].flatMap((i) => Object.keys(BUILDS).map((build) => ({ build, width: 768, i })));
const results = [];
// One page at a time; the fast walk three at a time, as it was when it hid them.
const queue = [...turns];
await Promise.all(Array.from({ length: PART === "walk" ? 3 : 1 }, async () => {
  for (let turn = queue.shift(); turn; turn = queue.shift()) {
    const { build, width, i } = turn;
    let page;
    try {
      page = await open(build, width, PART === "walk");
      const readings = await WAYS[PART](page, `${PART}-${width}-${i}-${build}`);
      const drawn = await page.evaluate(() => {
        let gap = [0, 0, 0];
        window.drawn.forEach(([t, y], k) => { const before = window.drawn[k - 1]; if (before && t - before[0] > gap[0]) gap = [t - before[0], before[1], y]; });
        return { inView: window.drawn.filter(([, , part]) => part >= 0.1).length, gap: gap.map(Math.round), high: document.documentElement.scrollHeight };
      });
      results.push({ ...turn, readings, drawn });
    } catch (error) {
      results.push({ ...turn, error: error.message.split("\n").slice(0, 4).join(" / ") });
    }
    await page?.context().close();
  }
}));

console.log(`${ENGINE} ${browser.version()}, ${PART}, motion on`);
const shows = (p) => p.opacity > 0.99;
for (const { build, width, i, readings, drawn, error } of results.sort((a, b) => a.width - b.width || a.i - b.i || a.build.localeCompare(b.build))) {
  if (error) { console.log(`\n${width} ${i} ${build}: ERROR ${error}`); continue; }
  console.log(`\n${width} ${i} ${build}: page ${drawn.high} px; frames drawn with a tenth of Features on the screen: ${drawn.inView}; longest wait for a frame ${drawn.gap[0]} ms, from ${drawn.gap[1]} to ${drawn.gap[2]} px`);
  for (const [when, pieces] of Object.entries(readings)) {
    const of = (section) => { const all = pieces.filter((p) => p.section === section); return `${section} ${all.filter(shows).length} of ${all.length}`; };
    const missing = pieces.filter((p) => p.inView && !shows(p));
    console.log(`  ${when}: ${of("Features")}, ${of("Safety")}; on the screen ${pieces.filter((p) => p.inView).length}, of them hidden ${missing.length}${missing.length ? `: ${missing.map((p) => `"${p.words}" opacity ${p.opacity} animation ${p.animation}`).join(", ")}` : ""}`);
  }
}
console.log("\nin short");
for (const width of [...new Set(turns.map((t) => t.width))]) for (const build of Object.keys(BUILDS)) {
  const mine = results.filter((r) => r.width === width && r.build === build);
  const whens = [...new Set(mine.flatMap((r) => Object.keys(r.readings ?? {})))];
  for (const when of whens) {
    const count = (ok) => mine.filter((r) => r.readings && ok(r.readings[when])).length;
    console.log(`  ${width} ${build.padEnd(6)} ${when}: nothing on the screen hidden ${count((p) => p.every((x) => !x.inView || shows(x)))} of ${mine.length}; all 8 of Features show ${count((p) => p.filter((x) => x.section === "Features").every(shows))} of ${mine.length}; all of Safety ${count((p) => p.filter((x) => x.section === "Safety").every(shows))} of ${mine.length}`);
  }
}
writeFileSync(`out/${ENGINE}-${PART}.json`, JSON.stringify(results, null, 1));
await browser.close();
servers.forEach((s) => s.close());
process.exit(0); // it reports; only a job that could not do its work ends red
