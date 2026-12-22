// The highlight is drawn with random strokes on every visit. For many drawings, at both widths: does the paint touch a letter
// of any other word in the headline? Two pictures of the same place, one with only those letters and one with only the paint,
// laid over each other. Hero B may not have a single pixel in common; today and A are measured for reference.
import { spawn } from "node:child_process";
import { chromium } from "playwright";

const WIDTHS = [
  { width: 390, height: 930, dpr: 2, phone: true },
  { width: 1440, height: 900, dpr: 1, phone: false },
];
const HIGHLIGHTED = { main: "people", "hero-a": "people", "hero-b": "Say hi" };
const DRAWINGS = 40;
const MARGIN = 30; // CSS pixels around the headline
const PORT = 8201;
const CSS = `
  html, body { background: #fff !important; }
  [data-show] body *, [data-show] body *::before, [data-show] body *::after { visibility: hidden !important; }
  [data-show="letters"] #hero h1, [data-show="letters"] #hero h1 :not([data-mark], [data-mark] *, svg, svg *) { visibility: visible !important; color: #000 !important; opacity: 1 !important; }
  [data-show="paint"] [data-paint], [data-show="paint"] [data-paint] * { visibility: visible !important; }`;

const names = Object.keys(HIGHLIGHTED);
const servers = names.map((build, i) => spawn("python3", ["-m", "http.server", String(PORT + i), "--bind", "127.0.0.1", "--directory", `built/dist/${build}`], { stdio: "ignore" }));
const browser = await chromium.launch({ channel: "chromium", args: ["--font-render-hinting=none"] });

async function measure(build, port, { width, height, dpr, phone }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, isMobile: phone, hasTouch: phone, serviceWorkers: "block", reducedMotion: "reduce" });
  await context.route("**/*", (route) => (route.request().method() === "GET" ? route.continue() : route.abort()));
  await context.addInitScript(() => {
    const drawing = Number(new URLSearchParams(location.search).get("drawing"));
    Math.random = () => drawing;
  });
  const page = await context.newPage();
  const scale = await context.newPage(); // only lays the two pictures over each other
  let [touching, worst] = [0, 0];
  for (let n = 0; n < DRAWINGS; n++) {
    await page.goto(`http://127.0.0.1:${port}/?drawing=${(n + 0.4242) / DRAWINGS}`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => document.querySelectorAll("#hero h1 svg path").length > 1);
    await page.waitForTimeout(300);
    await page.addStyleTag({ content: CSS });
    const clip = await page.evaluate(
      ([word, margin]) => {
        const mark = [...document.querySelectorAll("#hero h1 span")].filter((span) => span.textContent === word).at(-1);
        mark.dataset.mark = "";
        mark.parentElement.querySelector("svg").dataset.paint = "";
        const { x, y, width, height } = document.querySelector("#hero h1").getBoundingClientRect();
        return { x: Math.max(0, x - margin), y: y - margin, width: width + margin, height: height + 2 * margin };
      },
      [HIGHLIGHTED[build], MARGIN],
    );
    const shots = [];
    for (const show of ["letters", "paint"]) {
      await page.evaluate((what) => (document.documentElement.dataset.show = what), show);
      shots.push((await page.screenshot({ clip })).toString("base64"));
    }
    const seen = await scale.evaluate(async (pictures) => {
      const [letters, paint] = await Promise.all(
        pictures.map(async (png) => {
          const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
          canvas.drawImage(bitmap, 0, 0);
          return canvas.getImageData(0, 0, bitmap.width, bitmap.height).data;
        }),
      );
      const count = { letters: 0, paint: 0, both: 0 };
      // Blue is 255 on the white page, 0 in a letter, 10 in the paint. Anything visibly tinted counts.
      for (let i = 2; i < letters.length; i += 4) {
        const [letter, painted] = [letters[i] < 200, paint[i] < 200];
        count.letters += letter;
        count.paint += painted;
        count.both += letter && painted;
      }
      return count;
    }, shots);
    if (!seen.letters || !seen.paint) throw new Error(`${build} ${width}: nothing to measure, ${JSON.stringify(seen)}`);
    touching += seen.both > 0;
    worst = Math.max(worst, seen.both);
  }
  await context.close();
  return { build, width, touching, worst };
}

try {
  for (let i = 0; i < names.length; i++)
    for (let tries = 0; !(await fetch(`http://127.0.0.1:${PORT + i}/`).catch(() => null)); tries++) {
      if (tries > 40) throw new Error("no server");
      await new Promise((done) => setTimeout(done, 250));
    }
  const results = await Promise.all(names.flatMap((build, i) => WIDTHS.map((size) => measure(build, PORT + i, size))));
  for (const { build, width, touching, worst } of results)
    console.log(`${build} at ${width}, highlight on "${HIGHLIGHTED[build]}": the paint touches another word's letter in ${touching} of ${DRAWINGS} drawings, at worst ${worst} pixels`);
  if (results.some(({ build, touching }) => build === "hero-b" && touching)) process.exitCode = 1;
  if (!results.some(({ touching }) => touching)) console.log("no drawing of any build touches a letter: nothing here shows that a touch would be seen");
} finally {
  await browser.close();
  for (const server of servers) server.kill();
}
