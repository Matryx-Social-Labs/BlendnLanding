// ENGINE=chromium|webkit PART=... node features/features.mjs: do the pieces of "Features" show, with motion on,
// on main and on the motion branch, by turns? "webkit" is the runner's WebKit on Linux: nobody has tried Safari on a device here.
//   scroll, wide   a visitor's wheel, at 768 and at 820 and 1023
//   link, link-wide   the header's section link, clicked once the header has settled
//   walk   jumps faster than the page is drawn, to the end and back to the top
//   stop   the same jumps, but the page comes to rest with the heading in the middle of the screen
//   link-tablet, scroll-tablet   the link by a tap and a slow scroll at 768 on a tablet's page. In WebKit a plain window of 768 has
//          a scroll bar of 8 px and so the layout under 768, with the phone's menu and no link in the header.
//   tap    why a tap on that link never landed in WebKit: the same link, four ways
// It reports what it finds and ends green, a reading that could not be taken too: that is said as NOT MEASURED. Red is for a job
// that itself broke. Nothing is sent anywhere.
import { mkdirSync, writeFileSync } from "node:fs";
import * as playwright from "playwright";
import { fromHere, serve } from "../join/serve.mjs";

const { ENGINE = "chromium", PART = "scroll" } = process.env;
const BUILDS = { main: 8801, motion: 8802 };
mkdirSync("out", { recursive: true });
const servers = await Promise.all(Object.entries(BUILDS).map(([name, port]) => serve(`${process.cwd()}/built/${name}/dist`, port)));
const browser = await playwright[ENGINE].launch(ENGINE === "chromium" ? { channel: "chromium" } : {});
const COMPUTER = { hasTouch: false, isMobile: false };
const TOUCH = { hasTouch: true, isMobile: false }; // the wheel readings: isMobile takes no mouse wheel in WebKit
const TABLET = { hasTouch: true, isMobile: true };

async function open(build, width, device) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, ...device, serviceWorkers: "block", reducedMotion: "no-preference" });
  await fromHere(context);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.goto(`http://127.0.0.1:${BUILDS[build]}/`, { waitUntil: "load" });
  await page.waitForTimeout(700); // hydrated
  // Every frame drawn: when, where the page is, and how much of the section is on the screen. An observer looks once a frame.
  await page.evaluate(() => {
    window.drawn = []; window.stopped = Infinity;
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
  const part = (Math.min(bottom, innerHeight) - Math.max(top, 0)) / height;
  return { section: e.closest("#features") ? "Features" : "Safety", card: e.matches(".group"), words: e.textContent.trim().slice(0, 22), opacity: Number(opacity), animation: animationName, inView: part >= 0.1, sliver: part > 0 && part < 0.1 };
}));
const HEADING = "#features h2", LAST = "#safety figure";
const TABLETS = PART.endsWith("-tablet");
/** A visitor's scroll: about 100 px, a pause, again, until the middle of the piece is in the middle of the screen. By the wheel, or on a tablet's page, which takes none in WebKit, by script. */
async function scrollTo(page, selector) {
  if (!TABLETS) await page.mouse.move(12, 400);
  for (let i = 0; i < 250; i++) {
    const below = await page.locator(selector).first().evaluate((e) => { const { top, height } = e.getBoundingClientRect(); return top + height / 2 - innerHeight / 2; });
    if (below <= 0) return;
    await (TABLETS ? page.evaluate(() => scrollBy({ top: 100, behavior: "instant" })) : page.mouse.wheel(0, 100));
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

const linkOf = (page) => page.locator("header nav[aria-label=Primary] a", { hasText: "Features" });
/** The link as it is now: does it still fade or move, and what would a finger or a mouse meet at its middle? */
const look = (link) => link.evaluate((e) => {
  const { left, top, width, height } = e.getBoundingClientRect();
  const [x, y] = [left + width / 2, top + height / 2];
  const there = document.elementFromPoint(x, y);
  return { ms: Math.round(performance.now()), opacity: Number(getComputedStyle(e).opacity), running: e.getAnimations().filter((a) => a.playState !== "finished").length,
    on: x > 0 && y > 0 && x < innerWidth && y < innerHeight, meets: there === e || e.contains(there) ? "the link" : there ? `${there.tagName.toLowerCase()}.${String(there.className).slice(0, 60)}` : "nothing" };
});
async function settled(link) {
  for (let i = 0; i < 100; i++) {
    const now = await look(link);
    if (now.opacity === 1 && !now.running) return now;
    await link.page().waitForTimeout(100);
  }
  throw new Error("the header's link never settled");
}
const say = (s) => `${s.ms} ms after the page began: opacity ${s.opacity.toFixed(2)}, ${s.running} animations running, ${s.on ? "on the screen" : "OFF THE SCREEN"}, its middle meets ${s.meets}`;

const OUTCOMES = ["(1) frames were drawn at rest and every card on the screen showed by about 5 s", "(2) frames were drawn at rest and a card on the screen is still hidden at about 5 s", "(3) it cannot be told whether frames were drawn at rest"];
// Each way gives its readings in order; the second is taken after the visitor has gone on through the section and the next one.
const WAYS = {
  async scroll(page, name) {
    await scrollTo(page, HEADING); await page.waitForTimeout(2000);
    const first = await read(page);
    await picture(page, name);
    await scrollTo(page, LAST); await page.waitForTimeout(2000);
    return { "heading mid-screen": first, "after scrolling on": await read(page) };
  },
  async link(page, name, notes) {
    const link = linkOf(page);
    const at = await settled(link);
    notes.push(`the link ${say(at)}`);
    if (!at.on || at.meets !== "the link") throw new Error("a finding about the page: the settled link is covered or off the screen");
    await (TABLETS ? link.tap() : link.click());
    await page.waitForTimeout(300); await rest(page); await page.waitForTimeout(2000);
    notes.push(`the section comes to rest ${await page.evaluate(() => Math.round(document.getElementById("features").getBoundingClientRect().top))} px from the top`);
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
  async stop(page, name, notes) {
    const goal = () => page.locator(HEADING).evaluate((e) => { const { top, height } = e.getBoundingClientRect(); return Math.round(scrollY + top + height / 2 - innerHeight / 2); });
    const near = await goal(); // asked once, so the walk goes as fast as the one above
    for (let y = 0; y < near; y += 350) { await jumpTo(page, y); await page.waitForTimeout(160); }
    await jumpTo(page, await goal());
    await page.evaluate(() => { window.stopped = performance.now(); });
    // Two readings at rest and one after a scroll of 1 px. No picture before the last: taking one makes the browser draw a frame.
    const readings = {}, frames = {};
    const take = async (when) => {
      const at = await page.evaluate(() => { const since = window.drawn.filter(([t]) => t > stopped); return { ms: Math.round(performance.now() - stopped), frames: since.length, first: since.length ? Math.round(since[0][0] - stopped) : null }; });
      readings[when] = await read(page);
      frames[when] = at.frames;
      notes.push(`${when}: ${at.ms} ms after the stop, ${at.frames} frames drawn since${at.frames ? `, the first after ${at.first} ms` : ""}`);
    };
    await page.waitForTimeout(2000); await take("2 s at rest");
    await page.waitForTimeout(3000); await take("5 s at rest");
    await page.evaluate(() => scrollBy({ top: 1, behavior: "instant" }));
    await page.waitForTimeout(2000); await take("after a scroll of 1 px");
    await picture(page, name);
    const hidden = Object.values(readings).map((pieces) => pieces.filter((p) => p.card && p.inView && !shows(p)).map((p) => p.words));
    notes.push(hidden[0].length ? `CARDS HIDDEN AT 2 S: ${hidden[0].length}; of them showing at 5 s: ${hidden[0].filter((w) => !hidden[1].includes(w)).length}; still hidden then and showing after 1 px: ${hidden[1].filter((w) => !hidden[2].includes(w)).length}; hidden to the end: ${hidden[2].length}` : `no card hidden at 2 s${hidden[1].length || hidden[2].length ? `, BUT ${hidden[1].length} at 5 s and ${hidden[2].length} after 1 px` : ", nor later"}`);
    // What a visitor would have met by about 5 s.
    const rest = "5 s at rest";
    notes.push(`outcome: ${frames[rest] < 2 ? OUTCOMES[2] : hidden[1].length ? OUTCOMES[1] : OUTCOMES[0]}`);
    return readings;
  },
};
Object.assign(WAYS, { wide: WAYS.scroll, "link-wide": WAYS.link, "link-tablet": WAYS.link, "scroll-tablet": WAYS.scroll });
const engine = `${ENGINE} ${browser.version()}${ENGINE === "webkit" ? " (the runner's WebKit on Linux, not Safari on a Mac, an iPad or an iPhone)" : ""}`;
const shows = (p) => p.opacity > 0.99;
const words = (list) => list.map((p) => `"${p.words}" opacity ${p.opacity} animation ${p.animation}`).join(", ");

/** What the page itself says of the layout it is in, before anything is done to it. */
const layoutOf = (page) => page.evaluate(() => {
  const nav = document.querySelector("header nav[aria-label=Primary]").getBoundingClientRect();
  return `inner width ${innerWidth} px, ${document.documentElement.clientWidth} px for the page; the header's Primary nav is ${nav.width > 0 && nav.height > 0 ? `drawn (${Math.round(nav.width)} px wide)` : "NOT DRAWN"}`;
});

async function readings() {
  const [widths, times, device, side] = {
    scroll: [[768], 5, TOUCH, 1], wide: [[820, 1023], 1, TOUCH, 1], link: [[768], 5, COMPUTER, 1], "link-wide": [[820, 1023], 3, COMPUTER, 1],
    "link-tablet": [[768], 5, TABLET, 1], "scroll-tablet": [[768], 5, TABLET, 1],
    walk: [[768], 5, TABLET, 3], stop: [[768], 5, TABLET, 3], // three pages at a time, as when the walk hid them
  }[PART];
  const turns = widths.flatMap((width) => Array.from({ length: times }, (_, i) => i + 1).flatMap((i) => Object.keys(BUILDS).map((build) => ({ build, width, i }))));
  const results = [], queue = [...turns];
  await Promise.all(Array.from({ length: side }, async () => {
    for (let turn = queue.shift(); turn; turn = queue.shift()) {
      const { build, width, i } = turn;
      const errors = [];
      let done;
      while (!done && errors.length < 3) { // a turn that fails is taken again on a new page, and both are said
        let page;
        const notes = [];
        try {
          page = await open(build, width, device);
          const layout = await layoutOf(page);
          notes.push(`layout: ${layout}`);
          const pieces = await WAYS[PART](page, `${PART}-${width}-${i}-${build}`, notes);
          const drawn = await page.evaluate(() => {
            let gap = [0, 0, 0];
            const walked = window.drawn.filter(([t]) => t <= stopped);
            walked.forEach(([t, y], k) => { const before = walked[k - 1]; if (before && t - before[0] > gap[0]) gap = [t - before[0], before[1], y]; });
            const { top, height } = document.getElementById("features").getBoundingClientRect();
            return { inView: walked.filter(([, , part]) => part >= 0.1).length, gap: gap.map(Math.round), high: document.documentElement.scrollHeight, from: Math.round(top + scrollY), to: Math.round(top + scrollY + height) };
          });
          done = { ...turn, readings: pieces, layout, drawn, notes, errors };
        } catch (error) {
          errors.push([...notes, error.message].join("\n"));
        }
        await page?.context().close();
      }
      results.push(done ?? { ...turn, errors });
    }
  }));

  console.log(`${engine}, ${PART}, motion on`);
  for (const { build, width, i, readings, drawn, notes, errors } of results.sort((a, b) => a.width - b.width || a.i - b.i || a.build.localeCompare(b.build))) {
    console.log(`\n${width} ${i} ${build}: ${readings ? `page ${drawn.high} px, Features from ${drawn.from} to ${drawn.to}; frames drawn with a tenth of Features on the screen${PART === "stop" ? " before the stop" : ""}: ${drawn.inView}; longest wait for a frame ${drawn.gap[0]} ms, from ${drawn.gap[1]} to ${drawn.gap[2]} px` : "NOT MEASURED"}`);
    errors.forEach((e, k) => console.log(`  attempt ${k + 1} NOT MEASURED: ${e.replaceAll("\n", "\n    ")}`));
    notes?.forEach((n) => console.log(`  ${n}`));
    for (const [when, pieces] of Object.entries(readings ?? {})) {
      const of = (section) => { const all = pieces.filter((p) => p.section === section); return `${section} ${all.filter(shows).length} of ${all.length}`; };
      const missing = pieces.filter((p) => p.inView && !shows(p)), cards = pieces.filter((p) => p.card && p.inView), slivers = pieces.filter((p) => p.sliver && !shows(p));
      console.log(`  ${when}: ${of("Features")}, ${of("Safety")} show; on the screen ${pieces.filter((p) => p.inView).length}, of them hidden ${missing.length}${missing.length ? `: ${words(missing)}` : ""}; feature cards on the screen ${cards.length}, of them hidden ${cards.filter((p) => !shows(p)).length}${slivers.length ? `; under a tenth on the screen and hidden: ${words(slivers)}` : ""}`);
    }
  }
  console.log("\nin short");
  const worse = [];
  for (const width of widths) {
    const whens = [...new Set(results.flatMap((r) => Object.keys(r.readings ?? {})))];
    for (const build of Object.keys(BUILDS)) {
      const mine = results.filter((r) => r.width === width && r.build === build);
      const got = mine.filter((r) => r.readings);
      const failed = mine.reduce((n, r) => n + r.errors.length, 0);
      if (got.length < mine.length) console.log(`  ${width} ${build.padEnd(6)} NOT MEASURED: ${mine.length - got.length} of ${mine.length} runs gave no reading`);
      for (const layout of new Set(got.map((r) => r.layout))) console.log(`  ${width} ${build.padEnd(6)} measured in: ${layout} (${got.filter((r) => r.layout === layout).length} of ${mine.length} runs)`);
      if (failed) console.log(`  ${width} ${build.padEnd(6)} attempts that errored, NOT MEASURED: ${failed}`);
      if (PART === "stop") for (const outcome of OUTCOMES) console.log(`  ${width} ${build.padEnd(6)} ${outcome}: ${got.filter((r) => r.notes.includes(`outcome: ${outcome}`)).length} of ${mine.length} runs`);
      for (const when of got.length ? whens : []) {
        const count = (ok) => got.filter((r) => ok(r.readings[when])).length;
        console.log(`  ${width} ${build.padEnd(6)} ${when}: runs with a feature card on the screen still hidden ${count((p) => p.some((x) => x.card && x.inView && !shows(x)))} of ${got.length}; with any piece on the screen hidden ${count((p) => p.some((x) => x.inView && !shows(x)))} of ${got.length}; all 8 of Features show ${count((p) => p.filter((x) => x.section === "Features").every(shows))} of ${got.length}`);
      }
    }
    for (const r of results.filter((r) => r.width === width && r.build === "motion" && r.readings)) {
      const main = results.find((m) => m.width === width && m.i === r.i && m.build === "main")?.readings;
      if (main) for (const when of whens) r.readings[when].forEach((p, k) => { if (p.inView && !shows(p) && shows(main[when][k])) worse.push(`${width} run ${r.i} ${when}: "${p.words}"`); });
    }
  }
  const missed = results.filter((r) => !r.readings).length;
  console.log(`  a piece on the screen hidden on the branch where main shows it: ${worse.length ? worse.join("; ") : missed ? "none in what was read" : "none"}`);
  writeFileSync(`out/${ENGINE}-${PART}.json`, JSON.stringify(results, null, 1));
  return missed;
}

/** The link that no tap reached in WebKit: as the job did it, and with one thing changed at a time. A finding, never a red run. */
async function taps() {
  const CASES = [
    ["as the job did it: a tap, touch without a tablet's page, 0.7 s after load", TOUCH, false, "tap"],
    ["the same, once the header has settled", TOUCH, true, "tap"],
    ["a tablet's page, settled, a tap", TABLET, true, "tap"],
    ["a computer's page, settled, a click", COMPUTER, true, "click"],
  ];
  console.log(`${engine}, the Features link in the header at 768, motion on`);
  for (const [what, device, wait, act] of CASES) for (const build of Object.keys(BUILDS)) {
    console.log(`\n${what}; ${build}`);
    let page;
    try {
      page = await open(build, 768, device);
      const link = linkOf(page);
      console.log(`  before: ${say(await look(link))}`);
      if (wait) console.log(`  settled: ${say(await settled(link))}`);
      await page.evaluate(() => {
        window.came = [];
        for (const type of ["touchstart", "touchend", "touchcancel", "pointerdown", "pointerup", "mousedown", "click"]) addEventListener(type, (e) => came.push(`${type} on ${e.target.closest?.("a") ? `"${e.target.closest("a").textContent.trim()}"` : e.target.nodeName}`), { capture: true, passive: true });
      });
      const start = Date.now();
      const failed = await link[act]({ timeout: 8000 }).then(() => null, (error) => error.message);
      console.log(`  the ${act} ${failed ? `DID NOT RETURN in 8 s:\n    ${failed.replaceAll("\n", "\n    ")}` : `returned after ${Date.now() - start} ms`}`);
      await page.waitForTimeout(300); await rest(page); await page.waitForTimeout(2000);
      const after = await read(page);
      const seen = after.filter((p) => p.inView);
      console.log(`  the page got: ${await page.evaluate(() => came.join(", ")) || "no event at all"}\n  after it: ${say(await look(link))}; the page is at ${await page.evaluate(() => Math.round(scrollY))} px, Features ${await page.evaluate(() => Math.round(document.getElementById("features").getBoundingClientRect().top))} px from the top of the screen; on the screen ${seen.length}, of them hidden ${seen.filter((p) => !shows(p)).length}`);
    } catch (error) {
      console.log(`  NOT MEASURED: ${error.message.replaceAll("\n", "\n    ")}`);
    }
    await page?.context().close();
  }
  return 0;
}

const missed = PART === "tap" ? await taps() : await readings();
if (missed) console.log(`\nNOT MEASURED: ${missed} readings could not be taken`);
await browser.close();
servers.forEach((s) => s.close());
process.exit(0);
