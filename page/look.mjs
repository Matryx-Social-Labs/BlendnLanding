// node page/look.mjs: /child-safety at 390 and 1440, whole, and the home page's footer at 390, from the branch built as the
// live site is (a preview draws a yellow staging bar over the words). Nothing on the page is hidden or changed.
// Prints how each line breaks into rows, how wide the table is, each footer link's box, and what a screen reader is given.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { serve } from "../join/serve.mjs";

const BASE = "http://127.0.0.1:8601";
mkdirSync("out", { recursive: true });
const server = await serve(`${process.cwd()}/site/dist`, 8601);
const browser = await chromium.launch({ channel: "chromium", args: ["--font-render-hinting=none"] });

async function open(path, width) {
  const phone = width < 600;
  const context = await browser.newContext({ viewport: { width, height: phone ? 844 : 900 }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone, reducedMotion: "reduce", serviceWorkers: "block" }); // no drawn cursor waiting in the corner
  await context.route("**/*", (route) => (route.request().method() === "GET" ? route.continue() : route.abort()));
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const answer = await page.goto(BASE + path, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  // Down the page once, so that every picture on it has loaded, and back to the top.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) (scrollTo({ top: y, behavior: "instant" }), await new Promise((r) => setTimeout(r, 120)));
    scrollTo({ top: 0, behavior: "instant" });
  });
  await page.waitForTimeout(1500);
  if (await page.getByText("STAGING BUILD").count()) throw new Error("this is not the build the live site gets");
  const [inner, scroll] = await page.evaluate(() => [innerWidth, document.scrollingElement.scrollWidth]);
  console.log(`\n${path} at ${width}: ${answer.status()}, page ${scroll} wide in a window of ${inner}, errors: ${errors.join(" | ") || "none"}`);
  return page;
}

for (const width of [390, 1440]) {
  const page = await open("/child-safety", width);
  await page.screenshot({ path: `out/child-safety-${width}.png`, fullPage: true });
  const tall = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0, n = 1; y < tall; y += 900, n++) await page.screenshot({ path: `out/child-safety-${width}-part-${n}.png`, fullPage: true, clip: { x: 0, y, width, height: Math.min(900, tall - y) } });
  const { rows, table } = await page.evaluate(() => {
    const rows = [...document.querySelectorAll("main :is(h1,h2,p,li,th,td)")].map((e) => {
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
      return { tag: e.tagName.toLowerCase(), size: getComputedStyle(e).fontSize, lines: found.map((r) => r.words.join(" ")) };
    });
    const box = document.querySelector("main table").parentElement;
    return { rows, table: { box: box.clientWidth, table: box.scrollWidth } };
  });
  for (const { tag, size, lines } of rows) console.log(`  ${tag} ${size} ${lines.length}: ${lines.join(" / ")}`);
  console.log(`  longest row: ${Math.max(...rows.flatMap((r) => r.lines.map((l) => l.length)))} characters; the table is ${table.table} wide in a box of ${table.box}`);
  writeFileSync(`out/screen-reader-${width}.txt`, await page.locator("main").ariaSnapshot());
  await page.context().close();
}

const home = await open("/", 390);
const footer = await home.evaluate(() => document.querySelector("footer").getBoundingClientRect().toJSON());
await home.screenshot({ path: "out/home-footer-390.png", fullPage: true, clip: { x: 0, y: footer.y, width: footer.width, height: footer.height } });
for (const link of await home.locator("nav[aria-label=Policies] a").all()) {
  const { x, y, width, height } = await link.boundingBox();
  console.log(`  ${(await link.textContent()).padEnd(22)} left ${Math.round(x)} top ${Math.round(y)}, ${Math.round(width)} by ${Math.round(height)}`);
}
await browser.close();
server.close();
