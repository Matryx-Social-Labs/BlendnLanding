// The highlight is drawn with random strokes on every visit. For many drawings, at both widths: does the paint touch a letter
// of any other word in the headline? Two pictures of the same place, one with only those letters and one with only the paint,
// laid over each other. The branch may not have a single pixel in common; main is measured to show that a touch would be seen.
// And is any of the word itself cut off? The word alone, as it is and with nothing cut: the two pictures must be the same.
// ENGINE is chromium or webkit (Safari's); a Mac places this font lower than Linux does, so both systems are measured.
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import * as engines from "playwright";

const ENGINE = process.env.ENGINE ?? "chromium";

const WIDTHS = [
  { width: 390, height: 930, dpr: 2, phone: true },
  { width: 1440, height: 900, dpr: 1, phone: false },
];
const HIGHLIGHTED = { main: "people", pr: "people" };
const DRAWINGS = 40;
const MARGIN = 30; // CSS pixels around the headline
const PORT = 8201;
const CSS = `
  html, body { background: #fff !important; }
  [data-show] body *, [data-show] body *::before, [data-show] body *::after { visibility: hidden !important; }
  [data-show="letters"] #hero h1, [data-show="letters"] #hero h1 :not([data-mark], [data-mark] *, svg, svg *) { visibility: visible !important; color: #000 !important; opacity: 1 !important; }
  [data-show="word"] #hero h1 [data-mark] { visibility: visible !important; color: #000 !important; }
  [data-uncut] #hero h1 * { clip-path: none !important; }
  [data-tight] #hero h1 :has(> [data-mark]) { clip-path: inset(-0.2em -0.12em -0.04em) !important; }
  [data-show="paint"] [data-paint], [data-show="paint"] [data-paint] * { visibility: visible !important; }`;

const names = Object.keys(HIGHLIGHTED);
const servers = names.map((build, i) => spawn("python3", ["-m", "http.server", String(PORT + i), "--bind", "127.0.0.1", "--directory", `built/${build}`], { stdio: "ignore" }));
const browser = await engines[ENGINE].launch(ENGINE === "chromium" ? { channel: "chromium", args: ["--font-render-hinting=none"] } : {});

async function measure(build, port, { width, height, dpr, phone }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, isMobile: phone, hasTouch: phone, serviceWorkers: "block", reducedMotion: "reduce" });
  await context.route("**/*", (route) => (route.request().method() === "GET" ? route.continue() : route.abort()));
  await context.addInitScript(() => {
    const drawing = Number(new URLSearchParams(location.search).get("drawing"));
    Math.random = () => drawing;
  });
  const page = await context.newPage();
  const scale = await context.newPage(); // only lays the two pictures over each other
  let [touching, worst, cut, control, painted] = [0, 0, 0, 0, 0];
  for (let n = 0; n < DRAWINGS; n++) {
    await page.goto(`http://127.0.0.1:${port}/?drawing=${(n + 0.4242) / DRAWINGS}`);
    await page.evaluate(() => document.fonts.ready);
    // The highlight's own strokes: they come later than the underline's, and one run's pictures were taken before them.
    await page.waitForFunction((word) => {
      const mark = [...document.querySelectorAll("#hero h1 span")].filter((span) => span.textContent === word).at(-1);
      return mark?.parentElement.querySelector("svg path");
    }, HIGHLIGHTED[build]);
    await page.waitForTimeout(300);
    if (!n) writeFileSync(`out/hero-${build}-${process.platform}-${ENGINE}-${width}.png`, await page.screenshot());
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
    if (!n) {
      const word = async (flag) => {
        await page.evaluate((f) => { const { dataset } = document.documentElement; delete dataset.uncut; delete dataset.tight; dataset.show = "word"; if (f) dataset[f] = ""; }, flag);
        return (await page.screenshot({ clip })).toString("base64");
      };
      const [asIs, uncut, tight] = [await word(), await word("uncut"), await word("tight")];
      cut = await scale.evaluate(different, [asIs, uncut]);
      control = await scale.evaluate(different, [tight, uncut]);
      await page.evaluate(() => void delete document.documentElement.dataset.tight);
    }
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
    painted += seen.paint / DRAWINGS;
  }
  await context.close();
  return { build, width, touching, worst, cut, control, painted: Math.round(painted) };
}
/** In the page: how many pixels of two pictures differ. */
async function different(pictures) {
  const [a, b] = await Promise.all(
    pictures.map(async (png) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
      canvas.drawImage(bitmap, 0, 0);
      return canvas.getImageData(0, 0, bitmap.width, bitmap.height).data;
    }),
  );
  let count = 0;
  for (let i = 0; i < a.length; i += 4) count += Math.abs(a[i] - b[i]) > 8;
  return count;
}

try {
  for (let i = 0; i < names.length; i++)
    for (let tries = 0; !(await fetch(`http://127.0.0.1:${PORT + i}/`).catch(() => null)); tries++) {
      if (tries > 40) throw new Error("no server");
      await new Promise((done) => setTimeout(done, 250));
    }
  const results = await Promise.all(names.flatMap((build, i) => WIDTHS.map((size) => measure(build, PORT + i, size))));
  for (const { build, width, touching, worst, cut, control, painted } of results)
    console.log(`${process.platform}, ${ENGINE}, ${build} at ${width}: the paint touches another word's letter in ${touching} of ${DRAWINGS} drawings, at worst ${worst} pixels; pixels of the word cut off: ${cut} (${control} if the word itself were cut as the paint is); ${painted} pixels of paint on average`);
  // The cut takes a rim off the paint. Much less paint than on main would mean the engine hides the highlight.
  for (const { build, width, painted } of results.filter(({ build }) => build === "pr")) {
    const whole = results.find((r) => r.build === "main" && r.width === width).painted;
    console.log(`${build} at ${width}: ${Math.round((100 * painted) / whole)} percent of main's paint is left`);
    if (painted < 0.8 * whole) process.exitCode = 1;
  }
  if (results.some(({ build, touching, cut }) => build === "pr" && (touching || cut))) process.exitCode = 1;
  if (!results.some(({ touching }) => touching)) console.log("no drawing of any build touches a letter: nothing here shows that a touch would be seen");
} finally {
  await browser.close();
  for (const server of servers) server.kill();
}
