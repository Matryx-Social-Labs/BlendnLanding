// WIDTH=390|1440 node words/look.mjs: every changed section and page, main and the branch, before and after, and how each
// changed line breaks into rows.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { serve } from "../join/serve.mjs";

const WIDTH = Number(process.env.WIDTH);
const PHONE = WIDTH < 600;
const SIZE = { width: WIDTH, height: PHONE ? 844 : 900 };
const BUILDS = ["main", "pr"];
const PORT = 8501;
const HIDE_BAR = "header:has(nav), nav[aria-label=Primary] { visibility: hidden !important; }";
mkdirSync("out/pairs", { recursive: true });
const servers = await Promise.all(BUILDS.map((build, i) => serve(`${process.cwd()}/built/${build}`, PORT + i)));
const browser = await chromium.launch({ channel: "chromium", args: ["--font-render-hinting=none"] });
const taken = new Map();
const rows = new Map();
const wide = [];

async function open(build, path, dpr) {
  const context = await browser.newContext({ viewport: SIZE, deviceScaleFactor: dpr, isMobile: PHONE, hasTouch: PHONE, serviceWorkers: "block" });
  await context.route("**/*", (route) => (route.request().method() === "GET" ? route.continue() : route.abort()));
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${PORT + BUILDS.indexOf(build)}${path}`);
  await page.evaluate(() => document.fonts.ready);
  // Down the page once, so that everything that fades in has.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) (scrollTo({ top: y, behavior: "instant" }), await new Promise((r) => setTimeout(r, 180)));
  });
  const [inner, scroll] = await page.evaluate(() => [innerWidth, document.scrollingElement.scrollWidth]);
  if (scroll > inner) wide.push(`${build} ${path}: ${scroll} wide in a window of ${inner}`);
  return page;
}
const go = async (page, y) => (await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y), await page.waitForTimeout(900));
const save = (build, name, png) => (writeFileSync(`out/${name}-${build}-${WIDTH}.png`, png), taken.set(name, { ...taken.get(name), [build]: png }));

/** Every heading, paragraph, item and cell: its text, cut where the page cuts it. */
const measure = async (page, build, where) => {
  const lines = await page.evaluate(() => {
    const own = [...document.querySelectorAll("h1,h2,h3,p,li,td,figcaption,button,a[class*=cta]")].filter((e) => !e.querySelector("p,h1,h2,h3,li") && !e.closest("[aria-hidden=true]") && e.getClientRects().length && e.textContent.trim());
    return own.map((e) => {
      const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      const found = [];
      while (walker.nextNode())
        for (const { 0: word, index } of walker.currentNode.data.matchAll(/[^ \n]+/g)) {
          const range = document.createRange();
          range.setStart(walker.currentNode, index);
          range.setEnd(walker.currentNode, index + word.length);
          const { bottom } = range.getBoundingClientRect();
          const row = found.at(-1);
          if (row && Math.abs(row.bottom - bottom) < 8) row.words.push(word);
          else found.push({ bottom, words: [word] });
        }
      return `${e.tagName.toLowerCase()}  ${found.length}  ${found.map((r) => r.words.join(" ")).join(" / ")}`;
    });
  });
  rows.set(`${where} ${build}`, lines);
};

const openFaq = (page) => page.evaluate(() => { for (const e of document.querySelectorAll("#faq [role=region]")) { e.hidden = false; e.removeAttribute("hidden"); e.style.cssText = "display:block;height:auto;opacity:1;overflow:visible"; } });

await Promise.all(BUILDS.flatMap((build) => [home(build), documents(build)]));
async function home(build) {
  const page = await open(build, "/", PHONE ? 2 : 1);
  await page.addStyleTag({ content: HIDE_BAR });
  const top = (selector) => page.evaluate((s) => document.querySelector(s).getBoundingClientRect().top + scrollY, selector);
  const cards = await page.evaluate(() => document.querySelector("#why-humanoid").parentElement.getBoundingClientRect().top + scrollY);
  for (const [i, progress] of [0.15, 0.5, 0.85].entries()) {
    await go(page, cards + progress * 2 * SIZE.height);
    save(build, `card-${i + 1}`, await page.screenshot());
  }
  await go(page, (await top("#how-it-works")) - 20);
  save(build, "how-heading", await page.screenshot());
  for (const i of [2, 3]) {
    await page.evaluate((n) => document.querySelectorAll("#how-it-works li[data-step]")[n].scrollIntoView({ behavior: "instant", inline: "center", block: "center" }), i);
    await page.waitForTimeout(2500);
    save(build, `step-${i + 1}`, await page.screenshot());
  }
  await openFaq(page);
  for (const part of ["specifications", "features", "safety", "organizers", "faq", "download", "footer"]) {
    await page.locator(`#${part}`).scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
    save(build, part, await page.locator(`#${part}`).screenshot());
  }
  await measure(page, build, "/");
  await page.context().close();
}
async function documents(build) {
  for (const [name, path] of [["help", "/help"], ["safety-page", "/safety"], ["guidelines", "/community-guidelines"], ["friend", "/f/AbCdEfGhIjKlMnOpQrStU_"], ["not-found", "/no-such-page"]]) {
    const doc = await open(build, path, 1);
    await go(doc, 0);
    save(build, name, await doc.screenshot({ fullPage: true }));
    await measure(doc, build, path);
    await doc.context().close();
  }
}

// Before on the left, after on the right; a tall page in slices.
const board = await (await browser.newContext({ viewport: { width: 400, height: 400 } })).newPage();
const SLICE = 1500;
for (const [name, { main, pr }] of taken) {
  const [a, b] = [main, pr].map((png) => ({ width: png.readUInt32BE(16), height: png.readUInt32BE(20), src: `data:image/png;base64,${png.toString("base64")}` }));
  const shown = PHONE ? 390 : 960;
  const tall = Math.max(a.height * (shown / a.width), b.height * (shown / b.width));
  for (let i = 0; i * SLICE < tall; i++) {
    const height = Math.ceil(Math.min(SLICE, tall - i * SLICE));
    await board.setViewportSize({ width: shown * 2 + 20, height });
    await board.setContent(`<body style="margin:0;background:#c0c;display:flex;gap:20px;height:${height}px;overflow:hidden">${[a, b].map((p) => `<div style="width:${shown}px;height:${height}px;overflow:hidden"><img src="${p.src}" style="width:${shown}px;display:block;margin-top:${-i * SLICE}px"></div>`).join("")}`);
    await board.evaluate(() => Promise.all([...document.images].map((img) => img.decode())));
    await board.screenshot({ path: `out/pairs/${name}-${WIDTH}${tall > SLICE ? `-${String(i + 1).padStart(2, "0")}` : ""}.png` });
  }
}
await browser.close();
servers.forEach((s) => s.close());

console.log(`width ${WIDTH}. Wider than the window: ${wide.join("; ") || "no page of either build"}`);
for (const where of new Set([...rows.keys()].map((k) => k.replace(/ (main|pr)$/, "")))) {
  const [was, is] = BUILDS.map((b) => rows.get(`${where} ${b}`));
  const flat = (line) => line.replace(/^\S+ +\d+ +/, "").replaceAll(" / ", " ").replace(/['’]/g, "’");
  const gone = was.filter((l) => !is.some((m) => flat(m) === flat(l)));
  const come = is.filter((l) => !was.some((m) => flat(m) === flat(l)));
  const moved = is.filter((l) => was.some((m) => flat(m) === flat(l)) && !was.some((m) => m.replace(/['’]/g, "’") === l.replace(/['’]/g, "’")));
  console.log(`\n${where}: ${gone.length} lines gone, ${come.length} new, ${moved.length} the same words in other rows`);
  for (const l of gone) console.log(`  - ${l}`);
  for (const l of come) console.log(`  + ${l}${/ \/ \S+$/.test(l) ? "   <- one word on the last row" : ""}`);
  for (const l of moved) console.log(`  ~ ${l}`);
}
