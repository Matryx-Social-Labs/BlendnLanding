// ENGINE=chromium|webkit node motion/motion.mjs: what moves on main and on the motion branch, both built as the live site is.
// It reports what it finds and ends green. Nothing is sent anywhere.
import { mkdirSync } from "node:fs";
import * as playwright from "playwright";
import { fromHere, serve } from "../join/serve.mjs";

const ENGINE = process.env.ENGINE ?? "chromium";
const BUILDS = { main: 8701, motion: 8702 };
const NAMES = Object.keys(BUILDS);
const part = (n) => !process.env.PART || process.env.PART === String(n); // each on a runner of its own
mkdirSync("out", { recursive: true });
const servers = await Promise.all(Object.entries(BUILDS).map(([name, port]) => serve(`${process.cwd()}/built/${name}/dist`, port)));
const browser = await playwright[ENGINE].launch(ENGINE === "chromium" ? { channel: "chromium" } : {});

async function open(build, path, { width = 390, reduce = false, video = false, watch = false } = {}) {
  const touch = width < 1024;
  const height = touch ? 844 : 900;
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch, serviceWorkers: "block",
    reducedMotion: reduce ? "reduce" : "no-preference", ...(video && { recordVideo: { dir: "raw", size: { width, height } } }),
  });
  await fromHere(context);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  if (watch) await page.addInitScript(WATCH);
  // The host gives every invite link this one page (vercel.json).
  if (path.startsWith("/f/")) await page.route("**/f/*", (route) => route.fulfill({ path: `built/${build}/dist/invite.html`, contentType: "text/html; charset=utf-8" }));
  await page.goto(`http://127.0.0.1:${BUILDS[build]}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(700); // hydrated
  return page;
}
/** In the page, every frame: which animations and transitions take time, where the page is, how far the header's links travel. */
function WATCH() {
  window.moves = {}; window.ys = []; window.header = { low: Infinity, high: -Infinity, faint: 1 };
  const first = new WeakMap();
  const label = (e) => `${e.closest(".lp-root") ? "(app phone) " : ""}${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""}`;
  const look = () => {
    for (const a of document.getAnimations?.() ?? []) {
      const t = a.effect?.getComputedTiming?.();
      const [ms, wait] = [Number(t?.duration) || 0, Number(t?.delay) || 0];
      if (!a.effect?.target || (ms <= 0 && wait <= 0)) continue;
      const phone = a.effect.target.closest(".lp-root") ? "(app phone) " : "";
      const what = `${phone}${a.animationName ?? a.transitionProperty ?? "by script"}`;
      const m = (moves[what] ??= { ms: 0, on: {} });
      m.ms = Math.max(m.ms, Math.round(ms + wait)); m.on[label(a.effect.target)] = 1;
    }
    for (const e of document.querySelectorAll("header a")) {
      const { top, height } = e.getBoundingClientRect();
      if (!height) continue;
      if (!first.has(e)) first.set(e, top);
      const own = first.get(e);
      header.low = Math.min(header.low, top - own); header.high = Math.max(header.high, top - own); header.faint = Math.min(header.faint, Number(getComputedStyle(e).opacity));
    }
    ys.push(Math.round(scrollY));
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}
const settle = async (page) => page.evaluate(() => new Promise((done) => {
  let last = scrollY, since = performance.now(); const start = since;
  const look = () => { const now = performance.now(); if (scrollY !== last) { last = scrollY; since = now; } now - since > 600 || now - start > 6000 ? done() : requestAnimationFrame(look); };
  look();
}));
const jumpTo = (page, y) => page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
async function throughThePage(page, step = 500, wait = 120) {
  const high = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= high; y += step) { await jumpTo(page, y); await page.waitForTimeout(wait); }
}
const press = async (page, locator) => (page.viewportSize().width < 1024 ? locator.tap() : locator.click());
const MENU = "button[aria-controls=mobile-menu]";
const LOGO = 'header a[aria-label$="home"]';
/** Work in parallel, a few pages at a time; one that fails is a line in the report. */
async function pool(jobs, size, work) {
  const queue = [...jobs];
  await Promise.all(Array.from({ length: size }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) await work(job).catch((error) => console.log(`  ERROR ${JSON.stringify(job)}: ${error.message.split("\n")[0]}`));
  }));
}
console.log(`${ENGINE} ${browser.version()}`);

// 1. Where a section link comes to rest on a phone, ten times each. 100 px from the top is where the site means to stop.
if (part(1)) {
  const LINKS = { "Features, from the menu": ["#mobile-menu", "Features", "features"], "Contact, from the menu": ["#mobile-menu", "Contact", "footer"], "FAQ, from the footer": ["#footer", "FAQ", "faq"] };
  const rests = {};
  await pool(Object.keys(LINKS).flatMap((link) => NAMES.flatMap((build) => Array.from({ length: 10 }, (_, i) => ({ link, build, i })))), 4, async ({ link, build, i }) => {
    const [where, words, id] = LINKS[link];
    const page = await open(build, "/");
    if (where === "#footer") { await jumpTo(page, 1e6); await page.waitForTimeout(500); }
    else { await page.locator(MENU).tap(); await page.waitForTimeout(450); }
    await page.evaluate(() => { window.highs = new Set(); const look = () => { highs.add(document.documentElement.scrollHeight); requestAnimationFrame(look); }; look(); });
    await page.locator(`${where} a`, { hasText: words }).first().tap();
    await page.waitForTimeout(300);
    await settle(page);
    const r = await page.evaluate((id) => ({ top: Math.round(document.getElementById(id).getBoundingClientRect().top), end: innerHeight + scrollY >= document.documentElement.scrollHeight - 2, highs: [...highs] }), id);
    if (i === 0) await page.screenshot({ path: `out/${ENGINE}-1-rest-${id}-390-${build}.png` });
    ((rests[link] ??= {})[build] ??= []).push(r);
    await page.context().close();
  });
  console.log("\n1 a section link on a phone comes to rest (px from the top; 'end' is the end of the page)");
  for (const link of Object.keys(LINKS)) for (const build of NAMES) {
    const all = rests[link]?.[build] ?? [];
    const high = all.flatMap((r) => r.highs);
    console.log(`  ${link.padEnd(24)} ${build.padEnd(7)} ${all.map((r) => (r.end ? `end(${r.top})` : r.top)).join(", ")}; page height on the way ${Math.min(...high)} to ${Math.max(...high)}`);
  }
}

// 2. Reduced motion: what still moves, what is still hidden, and how the logo goes to the top.
if (part(2)) {
  const reduced = {};
  await pool(NAMES.flatMap((build) => [390, 1440].flatMap((width) => ["/", "/privacy", "/f/AAAAAAAAAAAAAAAAAAAAAA"].map((path) => ({ build, width, path })))), 4, async ({ build, width, path }) => {
    const page = await open(build, path, { width, reduce: true, watch: true });
    const note = [];
    const hidden = await page.evaluate(() => [...document.querySelectorAll("h1, h2, h3, main p, main li, main a, .pulse-chip, figure")].filter((e) => {
      if (e.closest("#mobile-menu, .lp-root, .humanoid-card")) return false;
      for (let x = e; x; x = x.parentElement) if (Number(getComputedStyle(x).opacity) < 0.1) return true;
      return false;
    }).length);
    note.push(`${hidden} pieces of text not visible after opening`);
    const head = await page.evaluate(() => header);
    if (Number.isFinite(head.low)) note.push(`header links travel ${Math.round(head.high - head.low)} px, faintest ${head.faint.toFixed(2)}`);
    if (path === "/") {
      await throughThePage(page, 400, 60);
      if (width === 390) { await page.locator(MENU).tap(); await page.waitForTimeout(400); await page.keyboard.press("Escape"); await page.waitForTimeout(400); }
      const question = page.locator("#faq button").first();
      await question.scrollIntoViewIfNeeded(); await press(page, question); await page.waitForTimeout(400);
      if (width === 1440) {
        const cta = page.locator("#organizers .cta-primary");
        await cta.scrollIntoViewIfNeeded(); await cta.hover(); await page.waitForTimeout(400);
        note.push(`button arrow under the mouse ${await cta.locator(".cta-arrow").evaluate((e) => getComputedStyle(e).transform)}`);
        const card = page.locator("#features .group").first();
        await card.scrollIntoViewIfNeeded(); await card.hover(); await page.waitForTimeout(400);
        note.push(`feature card under the mouse ${await card.evaluate((e) => getComputedStyle(e).transform)}`);
      }
      await jumpTo(page, 1e6); await page.waitForTimeout(400);
      await page.evaluate(() => { ys.length = 0; });
      await press(page, page.locator(LOGO).first());
      await page.waitForTimeout(300); await settle(page);
      note.push(`the logo goes to the top through ${await page.evaluate(() => new Set(ys).size)} places, ends at ${await page.evaluate(() => scrollY)}`);
    }
    const moves = await page.evaluate(() => Object.entries(window.moves).map(([what, m]) => ({ what, ms: m.ms, on: Object.keys(m.on).length })));
    reduced[`${path.slice(0, 9)} at ${width} ${build}`] = { note, moves };
    await page.context().close();
  });
  console.log("\n2 with motion reduced");
  for (const name of Object.keys(reduced).sort()) {
    const { note, moves } = reduced[name];
    const site = moves.filter((m) => !m.what.startsWith("(app phone)")), phone = moves.filter((m) => m.what.startsWith("(app phone)"));
    console.log(`  ${name}: ${site.length ? `STILL MOVES: ${site.map((m) => `${m.what} (${m.ms} ms)`).join(", ")}` : "nothing takes time"}${phone.length ? `; in the app phone, not this change: ${phone.map((m) => `${m.what.slice(12)} (${m.ms} ms)`).join(", ")}` : ""}`);
    for (const n of note) console.log(`      ${n}`);
  }
}

// 3. Without reduced motion: the home page once scrolled through and at rest again, element by element, and what moves as it opens.
if (part(3)) {
  console.log("\n3 for everyone else, the home page after a walk down and back: every element outside the app phone");
  const rest = {};
  await pool(NAMES.flatMap((build) => [390, 768, 1440].map((width) => ({ build, width }))), 3, async ({ build, width }) => {
    const page = await open(build, "/", { width, watch: true });
    const opened = await page.evaluate(() => document.documentElement.scrollHeight);
    await throughThePage(page, 350, 160);
    await page.waitForTimeout(1500);
    await jumpTo(page, 0);
    await page.waitForTimeout(1800);
    const all = await page.evaluate(() => [...document.body.querySelectorAll("*")].filter((e) => !e.closest(".lp-root, #mobile-menu, script, style, .rough-annotation")).map((e) => {
      const { x, y, width, height } = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      return { name: `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""} "${e.textContent.trim().slice(0, 24)}"`, at: [x, y, width, height].map((n) => n.toFixed(2)).join(" "), style: Object.fromEntries([...s].map((k) => [k, s.getPropertyValue(k)])) };
    }));
    const moves = await page.evaluate(() => Object.keys(window.moves).filter((m) => !m.startsWith("(app phone)")).sort().join(", "));
    await jumpTo(page, 1e6); await page.waitForTimeout(500);
    await page.evaluate(() => { ys.length = 0; });
    await press(page, page.locator(LOGO).first());
    await page.waitForTimeout(300); await settle(page);
    const glide = await page.evaluate(() => [new Set(ys).size, scrollY]);
    let lift = "";
    if (width === 1440) {
      const card = page.locator("#features .group").first();
      await card.scrollIntoViewIfNeeded(); await page.waitForTimeout(900); await card.hover(); await page.waitForTimeout(500);
      lift = await card.evaluate((e) => getComputedStyle(e).transform);
    }
    rest[`${width} ${build}`] = { opened, all, moves, glide, lift, high: await page.evaluate(() => document.documentElement.scrollHeight) };
    await page.context().close();
  });
  for (const width of [390, 768, 1440]) {
    const [was, is] = NAMES.map((build) => rest[`${width} ${build}`]);
    if (!was || !is) { console.log(`  ${width}: NOT READ`); continue; }
    const moved = was.all.filter((e, i) => e.at !== is.all[i]?.at || e.name !== is.all[i]?.name);
    const styles = {};
    was.all.forEach((e, i) => { for (const k of Object.keys(e.style)) if (is.all[i] && e.style[k] !== is.all[i].style[k]) (styles[k] ??= []).push(`${e.name} ${e.style[k]} -> ${is.all[i].style[k]}`); });
    console.log(`  ${width}: ${was.all.length} elements on main, ${is.all.length} on the branch; ${moved.length} in another place or size${moved.length ? ` (${moved.slice(0, 4).map((e) => e.name).join(", ")})` : ""}; styles that differ: ${Object.entries(styles).map(([k, v]) => `${k} on ${v.length} (${v[0].slice(0, 120)})`).join(", ") || "none"}`);
    for (const [build, r] of [["main", was], ["motion", is]]) console.log(`      ${build.padEnd(7)} page height as it opens ${r.opened}, at the end ${r.high}; the logo glides through ${r.glide[0]} places to ${r.glide[1]}${r.lift ? `; a feature card under the mouse: ${r.lift}` : ""}\n              moves: ${r.moves}`);
  }
}

// 4. Video, before and after.
if (part(4)) {
  const films = {
    "1-features-390": async (build) => {
      const page = await open(build, "/", { video: true });
      await page.locator(MENU).tap(); await page.waitForTimeout(600);
      await page.locator("#mobile-menu a", { hasText: "Features" }).tap();
      await page.waitForTimeout(300); await settle(page); await page.waitForTimeout(700);
      return page;
    },
    ...Object.fromEntries([390, 1440].map((width) => [`2-reduced-${width}`, async (build) => {
      const page = await open(build, "/", { width, reduce: true, video: true });
      await page.waitForTimeout(600);
      await throughThePage(page, 420, 170);
      const question = page.locator("#faq button").first();
      await question.scrollIntoViewIfNeeded(); await page.waitForTimeout(400); await press(page, question); await page.waitForTimeout(800);
      await press(page, page.locator(LOGO).first());
      await page.waitForTimeout(300); await settle(page); await page.waitForTimeout(500);
      return page;
    }])),
  };
  await pool(Object.keys(films).flatMap((film) => NAMES.map((build) => ({ film, build }))), 2, async ({ film, build }) => {
    const page = await films[film](build);
    const video = page.video();
    await page.context().close();
    await video.saveAs(`out/${ENGINE}-${film}-${build}.webm`);
  });
}

await browser.close();
servers.forEach((s) => s.close());
process.exit(0); // it reports; only a job that could not do its work ends red
