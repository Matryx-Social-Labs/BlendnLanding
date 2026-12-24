// node footer/footer.mjs: the footer's first block on the live site, pictured and measured. Nothing is typed, tapped or sent: the only
// thing done is scrolling, and the visit counter is refused. A picture that could not be taken is said as NOT MEASURED; the job ends green.
import { mkdirSync } from "node:fs";

const SITE = "https://www.blendn.app";
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const CASES = [["home-390", "/", PHONE], ["privacy-390", "/privacy", PHONE], ["home-1440", "/", { viewport: { width: 1440, height: 900 } }]];
mkdirSync("out", { recursive: true });
const version = () => fetch(`${SITE}/version.txt`, { cache: "no-store", signal: AbortSignal.timeout(10_000) }).then((r) => r.text()).then((t) => t.trim()).catch((e) => `NOT READ (${e.message})`);

async function look(browser, name, path, screen) {
  const context = await browser.newContext({ ...screen, serviceWorkers: "block" });
  try {
    const refused = new Set();
    await context.route("**/*", (route) => {
      const request = route.request();
      if (request.method() === "GET" && !/\/_vercel\/|insights/.test(request.url())) return route.continue();
      refused.add(`${request.method()} ${new URL(request.url()).pathname}`);
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    await page.goto(SITE + path, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    // The footer's top to the screen's top, or as near as the page's end lets it. Twice: what loads on the way can move it.
    for (let i = 0; i < 2; i++) {
      await page.evaluate(() => scrollTo({ top: document.getElementById("footer").getBoundingClientRect().top + scrollY, behavior: "instant" }));
      await page.waitForTimeout(1200);
    }
    await page.waitForFunction(() => [...document.querySelectorAll("#footer img")].every((i) => i.complete && i.naturalWidth));
    const seen = await page.evaluate(() => {
      const p = document.querySelector("#footer p");
      const box = p.getBoundingClientRect();
      const words = document.createRange();
      words.selectNodeContents(p);
      const right = Math.max(...[...words.getClientRects()].map((r) => r.right));
      const under = p.nextElementSibling?.getBoundingClientRect() ?? p.parentElement.nextElementSibling.getBoundingClientRect();
      const covered = [...words.getClientRects()].filter((r) => { const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !e || !p.contains(e); }).length;
      const html = document.documentElement;
      const row = parseFloat(getComputedStyle(p).lineHeight);
      const name = p.querySelector('a[href="https://www.matrixsociallabs.com/"]');
      const link = name.getBoundingClientRect();
      const pieces = name.getClientRects().length;
      return {
        words: p.textContent.replace(/\s+/g, " ").trim(), agent: navigator.userAgent,
        line: `paragraph ${Math.round(box.width)} by ${Math.round(box.height)} at ${Math.round(box.x)},${Math.round(box.y)}, ${Math.round(box.height / row)} rows, its words end at ${Math.round(right)}; ${Math.round(under.top - box.bottom)} px to the next block; pieces covered by something else: ${covered}; "${name.textContent}" is ${pieces === 1 && link.height <= row ? "on ONE row" : "BROKEN over rows"}: ${pieces} piece${pieces > 1 ? "s" : ""}, ${Math.round(link.width)} by ${Math.round(link.height)} at ${Math.round(link.x)},${Math.round(link.y)}, one row is ${Math.round(row)} high; screen ${innerWidth} wide; page scroll width ${html.scrollWidth} against client width ${html.clientWidth}`,
      };
    });
    await page.screenshot({ path: `out/${name}.png` });
    return `${name}.png, ${path}: ${seen.line}\n  "${seen.words}"\n  browser: ${seen.agent}\n  refused: ${[...refused].join(", ") || "nothing asked"}`;
  } finally {
    await context.close();
  }
}

console.log(`${SITE}, version.txt ${await version()}, ${new Date().toISOString()}\n`);
try {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ channel: "chromium" });
  const said = await Promise.all(CASES.map(async ([name, path, screen]) => {
    let why;
    for (let i = 0; i < 2; i++) try { return await look(browser, name, path, screen); } catch (e) { why = e.message.split("\n")[0]; }
    return `${name}, ${path}: NOT MEASURED (${why})`;
  }));
  console.log(said.join("\n\n"));
  await browser.close();
} catch (e) {
  console.log(`NOT MEASURED, no browser: ${e.message.split("\n")[0]}`);
}
console.log(`\nversion.txt after the pictures: ${await version()}`);
