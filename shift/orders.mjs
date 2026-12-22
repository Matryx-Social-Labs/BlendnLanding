// node shift/orders.mjs: how far a page jumps when the web font arrives, main and the branch, in each of the six orders in which
// its three files can come, 120 ms apart. The order is set here, so neither build can be lucky.
import { chromium } from "playwright";
import { serve } from "../join/serve.mjs";

const BUILDS = ["main", "pr"];
const PATHS = ["/help", "/safety", "/community-guidelines"];
const WIDTHS = [360, 375, 390, 412, 430, 1440];
// The files of weights 400, 500 and 700, by the start of their names.
const FILES = { r: "KFIAZD4", m: "7AHDUZ4", b: "GHM6WVH" };
const ORDERS = ["rmb", "rbm", "mrb", "brm", "mbr", "bmr"];
const GAP = 120;
const AT_ONCE = 8;
const PORT = 8601;
const servers = await Promise.all(BUILDS.map((build, i) => serve(`${process.cwd()}/built/${build}`, PORT + i)));
const browser = await chromium.launch({ channel: "chromium", args: ["--font-render-hinting=none"] });
const files = new Map();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function load({ build, path, width, order }) {
  const phone = width < 600;
  const context = await browser.newContext({ viewport: { width, height: phone ? 823 : 900 }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone, serviceWorkers: "block" });
  await context.route(/fontshare\.com/, async (route) => {
    const url = route.request().url();
    if (!files.has(url)) files.set(url, route.fetch().then(async (r) => ({ status: r.status(), headers: r.headers(), body: await r.body() })));
    const file = await files.get(url);
    const nth = [...order].findIndex((f) => url.includes(FILES[f]));
    if (/\.woff2/.test(url) && nth < 0) throw new Error(`a font file with no place in the order: ${url}`);
    await wait(/\.woff2/.test(url) ? 300 + GAP * nth : 150);
    await route.fulfill(file);
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.shifts = [];
    const box = (r) => `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        window.shifts.push({ value: e.value, moved: e.sources.map((s) => `${s.node?.nodeName.toLowerCase()} "${(s.node?.textContent ?? "").trim().slice(0, 36)}" ${box(s.previousRect)} -> ${box(s.currentRect)}`) });
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto(`http://127.0.0.1:${PORT + BUILDS.indexOf(build)}${path}`);
  await wait(1200);
  const { shifts, fonts } = await page.evaluate(() => ({ shifts: window.shifts, fonts: [...document.fonts].filter((f) => f.status === "loaded" && /satoshi/i.test(f.family)).length }));
  await context.close();
  return { build, path, width, order, shifts, fonts, total: shifts.reduce((sum, s) => sum + s.value, 0) };
}

const jobs = PATHS.flatMap((path) => WIDTHS.flatMap((width) => ORDERS.flatMap((order) => BUILDS.map((build) => ({ build, path, width, order })))));
const done = [];
await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (jobs.length) done.push(await load(jobs.shift())); }));
await browser.close();
servers.forEach((s) => s.close());

console.log(`loads ${done.length}, with no web font: ${done.filter((d) => !d.fonts).length}`);
console.log(`page\twidth\tbuild\t${ORDERS.join("\t")}\tmean\tworst`);
for (const path of PATHS) for (const width of WIDTHS) for (const build of BUILDS) {
  const row = ORDERS.map((order) => done.find((d) => d.build === build && d.path === path && d.width === width && d.order === order).total);
  console.log([path, width, build, ...row, row.reduce((a, b) => a + b) / row.length, Math.max(...row)].map((v) => (typeof v === "number" && v < 10 ? v.toFixed(3) : v)).join("\t"));
}
console.log("\nwhat moved, on a phone, where a load jumped by more than 0.05");
for (const d of done.filter((x) => x.total > 0.05 && x.width < 600)) for (const s of d.shifts) console.log(`${d.build} ${d.path} ${d.width} ${d.order} ${s.value.toFixed(3)}: ${s.moved.join(" | ")}`);
