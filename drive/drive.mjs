// node drive/drive.mjs: a drive of the live site. Pictures of every page, the home page by keyboard, its accessibility tree, an axe reading
// and the status of every link. Nothing is typed or sent, and the visit counter is refused. A reading that failed is named; the job ends green.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import * as run from "./page.mjs";

const SITE = "https://www.blendn.app";
const SIZES = { 390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }, 768: { viewport: { width: 768, height: 1024 } }, 1440: { viewport: { width: 1440, height: 900 } } };
const ROUTES = { home: "/", help: "/help", safety: "/safety", "community-guidelines": "/community-guidelines", privacy: "/privacy", terms: "/terms", "delete-account": "/delete-account", "no-such-page": "/no-such-page", "link-event": "/e/test", "link-venue": "/v/test", "link-check-in": "/c/test", "link-friend": "/f/test" };
const MAX_PX = 16_000; // Chromium repeats a picture past 16384 px, so a taller one is cut in parts
const SETTLE_MS = 700;
const WORKERS = 5;
// Never called: social pages, the stores and TestFlight, and whatever is not a web address.
const NOT_CALLED = /(^|\.)(instagram|facebook|linkedin|x|twitter|tiktok|youtube|threads|whatsapp|t|testflight\.apple|apps\.apple|play\.google)\.(com|net|me)$/;
const HIDE_FIXED = "[data-shot-fixed]{display:none!important}"; // or the fixed header covers the top of every section

mkdirSync("out", { recursive: true });
const failed = [];
const refused = new Set(); // what the pages asked for and did not get
const left = new Set(); // anything but a GET that was answered: there should be none
const links = new Map(); // address -> the pages it is on
const ids = new Map(); // path -> the ids on that page
const lines = { pages: new Set(), walk: new Set(), reduced: new Set(), axe: new Set() };
const short = (error) => String(error.message).split("\n")[0].slice(0, 200);
const version = () => fetch(`${SITE}/version.txt`, { cache: "no-store", signal: AbortSignal.timeout(10_000) }).then((r) => r.text()).then((t) => t.trim()).catch((e) => `NOT READ (${short(e)})`);

async function open(browser, path, width, options = {}) {
  const context = await browser.newContext({ ...SIZES[width], reducedMotion: "no-preference", serviceWorkers: "block", ...options });
  await context.route("**/*", (route) => {
    const request = route.request();
    const { host, hostname, pathname } = new URL(request.url());
    if (request.method() === "GET" && !/\/_vercel\/|insights/.test(request.url()) && !NOT_CALLED.test(hostname)) return route.continue();
    refused.add(`${request.method()} ${host}${pathname}`);
    return route.abort();
  });
  context.on("requestfinished", (request) => request.method() !== "GET" && left.add(`${request.method()} ${request.url()}`));
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  page.said = [];
  page.on("console", (m) => m.type() === "error" && !/ERR_FAILED/.test(m.text()) && page.said.push(m.text().slice(0, 200)));
  page.on("pageerror", (e) => page.said.push(`uncaught ${short(e)}`));
  const answer = await page.goto(SITE + path, { waitUntil: "load", timeout: 45_000 });
  page.status = answer.status();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(SETTLE_MS); // hydrated
  return page;
}

async function shoot(page, file, rect, { style, scale = "device", dpr = 1 }) {
  const step = Math.floor(MAX_PX / dpr);
  for (let top = 0; top < rect.height; top += step) {
    const part = rect.height > step ? `.part${top / step + 1}` : "";
    await page.screenshot({ path: `out/${file}${part}.png`, fullPage: true, clip: { ...rect, y: rect.y + top, height: Math.min(step, rect.height - top) }, style, scale });
  }
}

async function axe(page, name, width) {
  await page.evaluate(readFileSync("node_modules/axe-core/axe.min.js", "utf8"));
  const found = await page.evaluate(async () => {
    const { violations, incomplete } = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] });
    const tell = (list) => list.map((v) => `${v.id} (${v.impact}, ${v.nodes.length}): ${v.nodes.slice(0, 4).map((n) => `${n.target.join(" ")} | ${(n.any[0] ?? n.all[0] ?? n.none[0])?.message ?? ""}`).join(" || ")}`);
    return { broken: tell(violations), unsure: incomplete.map((v) => `${v.id} (${v.nodes.length})`) };
  });
  lines.axe.add(`${name} ${width}: ${found.broken.length} broken${found.broken.map((b) => `\n    ${b}`).join("")}\n    axe could not decide: ${found.unsure.join(", ") || "nothing"}`);
}

async function picture(browser, name, width) {
  const page = await open(browser, ROUTES[name], width);
  try {
    const blank = await page.evaluate(run.scrollThrough);
    await page.waitForTimeout(SETTLE_MS);
    const seen = await page.evaluate(run.facts);
    ids.set(ROUTES[name], new Set(seen.ids));
    for (const href of seen.links) {
      const address = new URL(href, SITE + ROUTES[name]).href;
      links.set(address, (links.get(address) ?? new Set()).add(name));
    }
    lines.pages.add([
      `${name} ${width}: HTTP ${page.status}, "${seen.title}"; wider than the screen by ${seen.wider} px; landmarks ${seen.landmarks.join(" ") || "NONE"}; forms and fields ${seen.forms}`,
      `    headings: ${seen.headings.join(" / ")}`,
      `    targets under 24 by 24, links inside a sentence left out: ${seen.small.join(", ") || "none"}`,
      `    console errors: ${page.said.join(" || ") || "none"}; pictures and fonts that failed: ${blank.join(", ") || "none"}`,
    ].join("\n"));
    if (name === "home") writeFileSync(`out/home-tree-${width}.txt`, await page.locator("body").ariaSnapshot());
    const all = await page.evaluate(run.markSections);
    await shoot(page, `${name}-${width}-full`, all, { scale: "css" });
    const dpr = SIZES[width].deviceScaleFactor;
    if (name === "home") {
      const parts = page.locator("[data-shot]");
      for (let i = 0; i < (await parts.count()); i++) {
        const { rect, isFixed, name: part } = await parts.nth(i).evaluate(run.bringIntoView, SETTLE_MS);
        if (rect.width && rect.height) await shoot(page, `home-${width}-${String(i + 1).padStart(2, "0")}-${part}`, rect, { style: isFixed ? "" : HIDE_FIXED, dpr });
      }
    }
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await axe(page, name, width).catch((e) => failed.push(`axe on ${name} ${width}: ${short(e)}`));
  } finally {
    await page.context().close();
  }
}

// Motion turned off in the system: what moves all the same, and what is not drawn before anyone scrolls.
async function reduced(browser, width) {
  const page = await open(browser, "/", width, { reducedMotion: "reduce" });
  try {
    await page.waitForTimeout(2000);
    const still = () => page.evaluate(() => ({
      moving: [...new Set(document.getAnimations().filter((a) => a.playState === "running" && a.effect.getComputedTiming().duration > 10).map((a) => `${a.animationName ?? a.transitionProperty ?? "script"} on ${a.effect.target?.className || a.effect.target?.tagName}`.slice(0, 90)))],
      unseen: [...document.querySelectorAll("main h2, main h3, main p, main li")].filter((el) => el.getClientRects().length && !el.closest("[aria-hidden=true]") && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map((el) => el.textContent.trim().slice(0, 50)),
    }));
    const before = await still();
    await page.screenshot({ path: `out/reduced-${width}-top-a.png` });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `out/reduced-${width}-top-b.png` });
    const same = readFileSync(`out/reduced-${width}-top-a.png`).equals(readFileSync(`out/reduced-${width}-top-b.png`));
    await page.evaluate(run.scrollThrough);
    await shoot(page, `reduced-${width}-full`, await page.evaluate(run.markSections), { scale: "css" });
    const after = await still();
    lines.reduced.add(`${width}: first screen 3 seconds apart ${same ? "is the same picture" : "is NOT the same picture"}; moving at the top: ${before.moving.join(", ") || "nothing"}; moving after a scroll: ${after.moving.join(", ") || "nothing"}; words not drawn before a scroll: ${before.unseen.join(" / ") || "none"}`);
  } finally {
    await page.context().close();
  }
}

const tell = (f) => (f ? `${f.tag} "${f.name}"${f.href ? ` -> ${f.href}` : ""} [${f.where}] ring ${f.ring || "NONE"}${f.inView ? "" : ", OUT OF VIEW"}${f.seen ? "" : ", COVERED"}` : "the page itself");
async function press(page, key, wait = 700) {
  await page.keyboard.press(key);
  await page.waitForTimeout(wait); // the page glides to what has the focus
  return page.evaluate(run.focused);
}

async function walk(browser, width) {
  const page = await open(browser, "/", width);
  try {
    const stops = [];
    let lost = 0; // past the last stop the browser itself has the focus once; twice running is the end
    for (let i = 1; i <= 120 && lost < 2; i++) {
      const at = await press(page, "Tab");
      lost = at ? 0 : lost + 1;
      if (!at) { stops.push(`    ${i}. nothing on the page has the focus`); continue; }
      if (at.again) { stops.push(`    then back on ${tell(at)}`); break; }
      stops.push(`    ${i}. ${tell(at)}`);
      const room = 24;
      const { width: w, height: h } = page.viewportSize();
      const x = Math.max(0, at.box.x - room), y = Math.max(0, at.box.y - room);
      const clip = { x, y, width: Math.min(w - x, at.box.width + 2 * room), height: Math.min(h - y, at.box.height + 2 * room) };
      if (at.inView && clip.width > 0 && clip.height > 0) await page.screenshot({ path: `out/walk-${width}-${String(i).padStart(2, "0")}.png`, clip });
    }
    lines.walk.add(`${width}: every stop, in order\n${stops.join("\n")}`);
  } finally {
    await page.context().close();
  }
}

async function skipLink(browser, width) {
  const page = await open(browser, "/", width);
  try {
    const first = await press(page, "Tab");
    await page.screenshot({ path: `out/skip-link-${width}.png`, clip: { x: 0, y: 0, width, height: 120 } });
    await press(page, "Enter", 1000);
    const landed = await page.evaluate(() => `${document.activeElement.tagName.toLowerCase()}#${document.activeElement.id}, page ${Math.round(scrollY)} px down`);
    lines.walk.add(`${width}: the skip link. First Tab: ${tell(first)}; Enter lands on ${landed}; next Tab: ${tell(await press(page, "Tab"))}`);
  } finally {
    await page.context().close();
  }
}

async function phoneMenu(browser) {
  const page = await open(browser, "/", 390);
  try {
    const button = page.locator("button[aria-controls=mobile-menu]");
    const state = () => page.evaluate(() => `expanded ${document.querySelector("button[aria-controls=mobile-menu]").getAttribute("aria-expanded")}, page behind ${document.querySelector("#main").closest("[inert]") ? "inert" : "free"}`);
    await button.focus();
    const opened = await press(page, "Enter");
    const said = [`opened with Enter: ${await state()}; focus on ${tell(opened)}`];
    await page.screenshot({ path: "out/menu-390-open.png" });
    const stops = [];
    for (let i = 0; i < 14; i++) stops.push(await press(page, "Tab", 200));
    said.push(`14 Tabs with it open: ${stops.map((s) => (s ? `${s.name} [${s.where}]` : "browser")).join(", ")}`);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(SETTLE_MS);
    said.push(`Escape: ${await state()}; focus ${(await button.evaluate((b) => b === document.activeElement)) ? "back on the menu button" : "NOT on the menu button"}`);
    await press(page, "Enter");
    await page.locator("#mobile-menu a[href*='#']").first().focus();
    const link = await page.evaluate(() => document.activeElement.getAttribute("href"));
    await press(page, "Enter", 1500);
    said.push(`Enter on its link ${link}: ${await state()}; focus on ${await page.evaluate(() => `${document.activeElement.tagName.toLowerCase()}#${document.activeElement.id}`)}`);
    await page.screenshot({ path: "out/menu-390-after-link.png" });
    lines.walk.add(`390: the phone menu\n    ${said.join("\n    ")}`);
  } finally {
    await page.context().close();
  }
}

async function callLinks(browser) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const agent = await context.newPage().then((page) => page.evaluate(() => navigator.userAgent));
  const rows = { called: [], not: [] };
  const answers = new Map();
  for (const [address, pages] of [...links].sort()) {
    const url = new URL(address);
    const on = `on ${[...pages].join(", ")}`;
    if (!/^https?:$/.test(url.protocol) || NOT_CALLED.test(url.hostname)) { rows.not.push(`${address}  ${on}`); continue; }
    const base = url.origin + url.pathname + url.search;
    if (!answers.has(base)) answers.set(base, await context.request.get(base, { timeout: 20_000, headers: { "user-agent": agent } }).then((r) => `${r.status()}${r.url() === base ? "" : `, ends at ${r.url()}`}`).catch((e) => `NOT READ (${short(e)})`));
    const target = url.hash && url.origin === SITE ? ids.get(url.pathname) : null;
    const anchor = !url.hash ? "" : !target ? ", its anchor was not looked for" : target.has(decodeURIComponent(url.hash.slice(1))) ? ", its anchor is there" : ", its anchor is MISSING";
    rows.called.push(`${answers.get(base)}${anchor}  ${address}  ${on}`);
  }
  await context.close();
  return { ...rows, agent, calls: answers.size };
}

const started = Date.now();
console.log(`${SITE}, version.txt ${await version()}, ${new Date().toISOString()}\n`);
try {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ channel: "chromium", args: ["--font-render-hinting=none"] }); // or Linux snaps letters to whole pixels
  const jobs = [
    ...[390, 768, 1440].map((width) => [`pictures of home at ${width}`, () => picture(browser, "home", width)]),
    ...[390, 1440].flatMap((width) => [
      [`the walk by keyboard at ${width}`, () => walk(browser, width)],
      [`the skip link at ${width}`, () => skipLink(browser, width)],
      [`motion turned off at ${width}`, () => reduced(browser, width)],
    ]),
    ["the phone menu", () => phoneMenu(browser)],
    ...Object.keys(ROUTES).slice(1).flatMap((name) => [390, 1440].map((width) => [`pictures of ${name} at ${width}`, () => picture(browser, name, width)])),
  ];
  const total = jobs.length;
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      let why;
      for (let i = 0; i < 2; i++) try { await job[1](); why = null; break; } catch (e) { why = short(e); }
      if (why) failed.push(`${job[0]}: NOT MEASURED (${why})`);
    }
  }));
  const { called, not, agent, calls } = await callLinks(browser);
  await browser.close();
  console.log(`browser: ${agent}\n${total} readings, ${Math.round((Date.now() - started) / 1000)} s\n`);
  console.log(`THE PAGES\n${[...lines.pages].sort().join("\n")}\n`);
  console.log(`BY KEYBOARD\n${[...lines.walk].sort().join("\n")}\n`);
  console.log(`MOTION TURNED OFF\n${[...lines.reduced].sort().join("\n")}\n`);
  console.log(`AXE\n${[...lines.axe].sort().join("\n")}\n`);
  console.log(`LINKS CALLED: ${called.length}, with ${calls} requests\n  ${called.join("\n  ")}\n`);
  console.log(`LINKS NOT CALLED: ${not.length}\n  ${not.join("\n  ")}\n`);
} catch (e) {
  failed.push(`everything: NOT MEASURED (${short(e)})`);
}
console.log(`SENDING REQUESTS THAT LEFT: ${left.size}${[...left].map((l) => ` ${l}`).join("")}. Refused on the way: ${[...refused].join(", ") || "nothing"}`);
console.log(`A screen reader cannot run here: the accessibility tree is saved as text, and nobody has listened to it.`);
console.log(`READINGS THAT FAILED: ${failed.length}${failed.map((f) => `\n  ${f}`).join("")}`);
console.log(`\nversion.txt after: ${await version()}`);
