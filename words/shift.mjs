// node words/shift.mjs: how far each page jumps when the web font arrives, main and the branch, at five widths. The font's
// files are held back for the same time in every load, once all together and once one after another, so a load cannot be lucky.
import { chromium } from "playwright";
import { serve } from "../join/serve.mjs";

const BUILDS = ["main", "pr"];
const PATHS = ["/", "/help", "/safety", "/community-guidelines", "/privacy", "/terms"];
const WIDTHS = [360, 390, 412, 430, 1440];
const ORDERS = { together: 0, "one by one": 120 };
const AT_ONCE = 6;
const PORT = 8601;
const servers = await Promise.all(BUILDS.map((build, i) => serve(`${process.cwd()}/built/${build}`, PORT + i)));
const browser = await chromium.launch({ channel: "chromium", args: ["--font-render-hinting=none"] });
const files = new Map();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function load({ build, path, width, order }) {
  const phone = width < 600;
  const context = await browser.newContext({ viewport: { width, height: phone ? 823 : 900 }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone, serviceWorkers: "block" });
  let nth = 0;
  await context.route(/fontshare\.com/, async (route) => {
    const url = route.request().url();
    if (!files.has(url)) files.set(url, route.fetch().then(async (r) => ({ status: r.status(), headers: r.headers(), body: await r.body() })));
    const file = await files.get(url);
    await wait(/\.woff2/.test(url) ? 400 + ORDERS[order] * nth++ : 200);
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
  await wait(1600);
  const { shifts, fonts } = await page.evaluate(() => ({ shifts: window.shifts, fonts: [...document.fonts].filter((f) => f.status === "loaded" && /satoshi/i.test(f.family)).length }));
  await context.close();
  return { build, path, width, order, shifts, fonts, total: shifts.reduce((sum, s) => sum + s.value, 0) };
}

const jobs = PATHS.flatMap((path) => WIDTHS.flatMap((width) => Object.keys(ORDERS).flatMap((order) => BUILDS.map((build) => ({ build, path, width, order })))));
const done = [];
await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (jobs.length) done.push(await load(jobs.shift())); }));
await browser.close();
servers.forEach((s) => s.close());

console.log(`loads ${done.length}, with no web font: ${done.filter((d) => !d.fonts).length}`);
console.log("page\twidth\tfont files\tmain\tbranch");
for (const path of PATHS) for (const width of WIDTHS) for (const order of Object.keys(ORDERS)) {
  const [was, is] = BUILDS.map((build) => done.find((d) => d.build === build && d.path === path && d.width === width && d.order === order));
  console.log([path, width, order, was.total.toFixed(3), is.total.toFixed(3), is.total > was.total + 0.01 ? "MORE" : is.total < was.total - 0.01 ? "less" : ""].join("\t"));
}
console.log("\nwhat moved, where a load jumped by more than 0.05");
for (const d of done.filter((x) => x.total > 0.05)) for (const s of d.shifts) console.log(`${d.build} ${d.path} ${d.width} ${d.order} ${s.value.toFixed(3)}: ${s.moved.join(" | ")}`);
