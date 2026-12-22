// ENGINE=chromium|webkit node live/live.mjs: the phone menu, opened on the live site and pictured. The only things done are
// scrolling and one tap on the menu button. Nothing but plain reads leaves this machine: the visit counter is refused too.
import { mkdirSync } from "node:fs";
import * as playwright from "playwright";

const ENGINE = process.env.ENGINE ?? "chromium";
const SITE = "https://www.blendn.app";
mkdirSync("out", { recursive: true });
const version = async () => (await fetch(`${SITE}/version.txt`, { cache: "no-store", signal: AbortSignal.timeout(10_000) })).text().then((t) => t.trim());
const before = await version();
console.log(`${ENGINE}, ${SITE}, version.txt ${before}, ${new Date().toISOString()}`);
const browser = await playwright[ENGINE].launch(ENGINE === "chromium" ? { channel: "chromium" } : {});
let whole = true;
for (const [name, path, down] of [["home-scrolled", "/", 900], ["privacy", "/privacy", 0]]) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: "block" });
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
  await page.waitForTimeout(1500);
  if (down) await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), down);
  await page.waitForTimeout(800);
  const y = await page.evaluate(() => Math.round(scrollY));
  await page.screenshot({ path: `out/${ENGINE}-${name}-before.png` });
  await page.locator("button[aria-controls=mobile-menu]").tap();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `out/${ENGINE}-${name}-menu-open.png` });
  const seen = await page.evaluate(() => {
    const menu = document.getElementById("mobile-menu");
    const box = menu.getBoundingClientRect();
    const entries = [...menu.querySelectorAll("a, button")].map((e) => {
      const r = e.getBoundingClientRect();
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return { words: (e.getAttribute("aria-label") ?? e.textContent).trim(), shown: r.top >= 0 && r.bottom <= innerHeight && e.contains(top) };
    });
    return { top: box.top, width: box.width, height: box.height, screen: `${innerWidth} by ${innerHeight}`, fills: box.top <= 0 && box.bottom >= innerHeight && box.width >= innerWidth, entries };
  });
  const ok = seen.fills && seen.entries.every((e) => e.shown);
  whole &&= ok;
  console.log(`\n${path}, ${y} px down: the menu is ${ok ? "WHOLE" : "NOT WHOLE"}: ${Math.round(seen.width)} by ${Math.round(seen.height)}, from ${Math.round(seen.top)}, on a screen of ${seen.screen}`);
  console.log(`  shown and on top: ${seen.entries.filter((e) => e.shown).map((e) => e.words).join(", ")}`);
  console.log(`  not shown: ${seen.entries.filter((e) => !e.shown).map((e) => e.words).join(", ") || "none"}`);
  console.log(`  refused: ${[...refused].join(", ") || "nothing asked"}`);
  await context.close();
}
await browser.close();
const after = await version();
console.log(`\nversion.txt after the pictures: ${after}${after === before ? "" : " (IT CHANGED)"}`);
process.exit(whole && after === before ? 0 : 1);
