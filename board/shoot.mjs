// Serves each build on this machine and shoots its first section, header included, at 390 and 1440 wide.
// Then lays today, A and B side by side, one sheet per width.
import { spawn } from "node:child_process";
import { copyFile, readFile } from "node:fs/promises";
import { chromium } from "playwright";

// Tall enough for the whole hero, so the shot is the window itself: a full-page shot starts the header's fade-in again
// and loses the photo.
const WIDTHS = [
  { width: 390, height: 930, dpr: 2, phone: true },
  { width: 1440, height: 900, dpr: 1, phone: false },
];
const BUILDS = ["main", "hero-a", "hero-b"];
// The site draws its own mouse pointer, which waits in the top left corner until the mouse moves.
const NO_POINTER = 'svg:has([id="filter0_d_91_7928"]) { display: none !important; }';
const BOARD = [
  ["main", "Today", "The page as it is now."],
  ["hero-a", "A", "Today's headline, a new line under it, a new note at the button."],
  ["hero-b", "B", "A new headline, its own line under it, A's note at the button."],
];
const FIRST_PORT = 8101;
const SETTLE_MS = 3000; // the fade-ins, then the two hand-drawn marks

const file = (build, width) => `out/hero-${build}-${width}.png`;
const servers = BUILDS.map((build, i) =>
  spawn("python3", ["-m", "http.server", String(FIRST_PORT + i), "--bind", "127.0.0.1", "--directory", `built/dist/${build}`], { stdio: "ignore" }),
);
// The full browser, not the small headless one. The flag: or Linux spaces letters unevenly.
const ARGS = ["--font-render-hinting=none"];
const browser = await chromium.launch({ channel: "chromium", args: ARGS });

async function open(url) {
  for (let tries = 0; ; tries++)
    try {
      return await fetch(url);
    } catch (error) {
      if (tries === 40) throw error;
      await new Promise((done) => setTimeout(done, 250));
    }
}

async function openHome(port, { width, height, dpr, phone }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, isMobile: phone, hasTouch: phone, serviceWorkers: "block" });
  // Read only: no page view or beacon leaves the runner.
  await context.route("**/*", (route) => (route.request().method() === "GET" ? route.continue() : route.abort()));
  // The marks are sketched with random strokes: the same strokes every time, or no two shots would be the same file.
  await context.addInitScript(() => {
    Math.random = () => 0.4242;
  });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.addStyleTag({ content: NO_POINTER });
  return page;
}

/** Links in the header that are there but cannot be seen. */
const unseen = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("header a")]
      .filter((a) => a.checkVisibility({ visibilityProperty: true }) && !a.closest("#mobile-menu") && getComputedStyle(a).opacity !== "1")
      .map((a) => a.innerText || a.ariaLabel),
  );

/** The supporting line as it breaks on the page. */
const lines = (page) =>
  page.evaluate(() => {
    const node = document.querySelector("#hero p").firstChild;
    const rows = new Map();
    for (const { 0: word, index } of node.data.matchAll(/\S+/g)) {
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + word.length);
      const top = Math.round(range.getBoundingClientRect().top);
      rows.set(top, [...(rows.get(top) ?? []), word]);
    }
    return [...rows.values()].map((words) => words.join(" ")).join(" / ");
  });

async function shootHero(build, port, size) {
  const { width, height } = size;
  const page = await openHome(port, size);
  const seen = await page.evaluate(async () => {
    await document.fonts.ready;
    const hero = document.querySelector("#hero");
    await Promise.all([...hero.querySelectorAll("img")].map((img) => ((img.decoding = "sync"), img.decode())));
    return { fonts: [...document.fonts].map((f) => `${f.family} ${f.weight} ${f.status}`), words: hero.innerText.replace(/\s+/g, " ").trim() };
  });
  const failed = seen.fonts.filter((font) => font.endsWith("error"));
  if (failed.length || !seen.fonts.some((font) => font.endsWith("loaded"))) throw new Error(`${build} ${width}: fonts ${seen.fonts}`);
  await page.waitForTimeout(SETTLE_MS);
  const hidden = await unseen(page);
  const bottom = await page.evaluate(() => Math.round(document.querySelector("#hero").getBoundingClientRect().bottom));
  if (hidden.length || bottom > height) throw new Error(`${build} ${width}: the hero ends at ${bottom}, not seen in the header: ${hidden}`);
  await page.screenshot({ path: file(build, width) });
  console.log(`${build} at ${width}: the hero ends at ${bottom} of ${height}. ${seen.words}\n    ${await lines(page)}`);
  await page.context().close();
}

async function layOut({ width, dpr }) {
  const figures = await Promise.all(
    BOARD.map(async ([build, name, what]) => {
      const png = (await readFile(file(build, width))).toString("base64");
      return `<figure><figcaption><b>${name}</b> ${what}</figcaption><img width="${width}" src="data:image/png;base64,${png}"></figure>`;
    }),
  );
  const page = await browser.newPage({ deviceScaleFactor: dpr, viewport: { width: width === 390 ? 1330 : 1520, height: 900 } });
  await page.setContent(`<style>body{margin:0;padding:40px;background:#e9e7e4;font:18px/26px system-ui,sans-serif;color:#111;display:flex;gap:40px;flex-direction:${width === 390 ? "row" : "column"};width:max-content}
    figure{margin:0;width:${width}px}figcaption{min-height:${width === 390 ? 78 : 40}px}img{display:block}</style>${figures.join("")}`);
  await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())));
  await page.screenshot({ path: `out/board-${width}.png`, fullPage: true });
  await page.close();
}

try {
  for (const [i, build] of BUILDS.entries()) {
    await open(`http://127.0.0.1:${FIRST_PORT + i}/`);
    for (const size of WIDTHS) await shootHero(build, FIRST_PORT + i, size);
  }
  for (const size of WIDTHS) await layOut(size);
  await copyFile("board/READ-ME.txt", "out/READ-ME.txt");
} finally {
  await browser.close();
  for (const server of servers) server.kill();
}
