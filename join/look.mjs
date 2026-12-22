// node join/look.mjs: the branch in a real browser, beside main and beside column A of the hero board.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import jsqr from "jsqr";
import * as engines from "playwright";
import { fromHere, NO_BARS, serve } from "./serve.mjs";

const PHONE = { width: 390, height: 930, dpr: 2, phone: true };
const TABLET = { width: 768, height: 1024, dpr: 1, phone: false };
const NARROW = { width: 700, height: 900, dpr: 1, phone: false }; // a half-screen window, or a computer at 200%
const ON_ITS_SIDE = { width: 844, height: 390, dpr: 2, phone: true };
const DESKTOP = { width: 1440, height: 900, dpr: 1, phone: false };
// column-a: the board's patch as it was. column-a-now: the same with the button's new label and the longer note.
const BUILDS = ["main", "pr", "column-a", "column-a-now"];
const PORT = 8401;
const ENGINE = process.env.ENGINE ?? "chromium"; // or webkit, Safari's
const MAC = process.platform === "darwin"; // there only the hero and the join block, at 390 and 1440
const at = (build) => `http://127.0.0.1:${PORT + BUILDS.indexOf(build)}`;
const NO_POINTER = 'svg:has([id="filter0_d_91_7928"]) { display: none !important; }';
const SETTLE_MS = 3000;
const jsQR = jsqr.default ?? jsqr;
const failures = [];
const report = [];
const say = (line) => report.push(line);
const check = (ok, line) => (say(`${ok ? "ok  " : "FAIL"} ${line}`), ok || failures.push(line));

mkdirSync("out", { recursive: true });
const servers = await Promise.all(BUILDS.map((build, i) => serve(`${process.cwd()}/built/${build}`, PORT + i)));
const browser = await engines[ENGINE].launch(ENGINE === "chromium" ? { channel: "chromium", args: ["--font-render-hinting=none"] } : {});

async function open(build, { width, height, dpr, phone }, path = "/", bars = false) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, isMobile: phone, hasTouch: phone, serviceWorkers: "block" });
  await fromHere(context);
  await context.addInitScript(() => void (Math.random = () => 0.4242));
  const page = await context.newPage();
  const requests = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto(at(build) + path);
  await page.addStyleTag({ content: bars ? NO_POINTER : NO_POINTER + NO_BARS });
  if (!bars) await page.waitForFunction(() => document.documentElement.clientWidth === innerWidth);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.querySelectorAll("#hero img")].map((img) => ((img.decoding = "sync"), img.decode())));
  });
  return { page, requests, close: () => context.close() };
}
/** A picture once it no longer changes: a drawing still in motion made one run of two differ from the other. */
async function still(page, options) {
  for (let last, i = 0; i < 12; i++) {
    const shot = await page.screenshot(options);
    if (last?.equals(shot)) return shot;
    last = shot;
    await page.waitForTimeout(500);
  }
  throw new Error("the picture never stops changing");
}
/** The rows a text falls into on the page. */
const rows = (page, selector) =>
  page.evaluate((s) => {
    const walker = document.createTreeWalker(document.querySelector(s), NodeFilter.SHOW_TEXT);
    const found = new Map();
    while (walker.nextNode())
      for (const { 0: word, index } of walker.currentNode.data.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(walker.currentNode, index);
        range.setEnd(walker.currentNode, index + word.length);
        const { bottom } = range.getBoundingClientRect();
        const row = [...found.keys()].find((b) => Math.abs(b - bottom) < 6) ?? bottom;
        found.set(row, [...(found.get(row) ?? []), word]);
      }
    return [...found.values()].map((words) => words.join(" ")).join(" / ");
  }, selector);
const NOTE = "#hero span.text-gray-700";

async function hero(build, size, again = "") {
  const { page, close } = await open(build, size);
  // The highlight behind the word comes late in Safari's engine on a Mac: one picture was taken before it.
  await page.waitForFunction(() => [...document.querySelectorAll("#hero h1 span")].filter((s) => s.textContent === "people").at(-1)?.parentElement.querySelector("svg path"));
  await page.waitForTimeout(SETTLE_MS);
  const file = `out/hero-${build}-${size.width}${again}.png`;
  writeFileSync(file, await still(page));
  // The highlighted word, and the underline: any build, column A's too, draws that line in one of two ways, a hair apart.
  const drawn = await page.evaluate(() => ["people", "already at"].map((text) => {
    const span = [...document.querySelectorAll("#hero h1 span")].filter((s) => s.textContent === text).at(-1);
    const { x, y, width, height } = span.getBoundingClientRect();
    const em = parseFloat(getComputedStyle(span).fontSize);
    return text === "people" ? { x: x - em, y: y - em / 2, width: width + 2 * em, height: height + em } : { x: x - em / 4, y: y + height - em / 4, width: width + em / 2, height: em / 2 };
  }));
  const bottom = await page.evaluate(() => Math.round(document.querySelector("#hero").getBoundingClientRect().bottom));
  say(`     hero, ${build} at ${size.width}: ends at ${bottom} of ${size.height}; ${await rows(page, "#hero h1")} | ${await rows(page, "#hero p")} | ${await rows(page, NOTE)}`);
  await close();
  return { file, drawn, dpr: size.dpr };
}
/** Pixels that differ between two shots, and how many of them are outside the boxes. */
async function pixels(one, two) {
  const page = await browser.newPage();
  const seen = await page.evaluate(
    async ([pictures, boxes]) => {
      const [a, b] = await Promise.all(
        pictures.map(async (png) => {
          const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
          canvas.drawImage(bitmap, 0, 0);
          return canvas.getImageData(0, 0, bitmap.width, bitmap.height);
        }),
      );
      const seen = { all: 0, faint: 0, outside: 0, most: 0, left: Infinity, top: Infinity, right: 0, bottom: 0 };
      for (let i = 0; i < a.data.length; i += 4) {
        if (a.data[i] === b.data[i] && a.data[i + 1] === b.data[i + 1] && a.data[i + 2] === b.data[i + 2]) continue;
        const [x, y] = [(i / 4) % a.width, Math.floor(i / 4 / a.width)];
        seen.all++;
        if (boxes.some((box) => x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height)) continue;
        const apart = Math.max(...[0, 1, 2].map((c) => Math.abs(a.data[i + c] - b.data[i + c])));
        if (apart === 1) { seen.faint++; continue; } // rounding: a Mac draws one build twice with such pixels, see the control
        seen.outside++;
        seen.most = Math.max(seen.most, apart);
        Object.assign(seen, { left: Math.min(seen.left, x), top: Math.min(seen.top, y), right: Math.max(seen.right, x), bottom: Math.max(seen.bottom, y) });
      }
      return seen;
    },
    [[one.file, two.file].map((f) => readFileSync(f).toString("base64")), one.drawn.map((box) => Object.fromEntries(Object.entries(box).map(([k, v]) => [k, v * one.dpr])))],
  );
  await page.close();
  return seen;
}

async function heroes(size) {
  const shots = Object.fromEntries(await Promise.all(BUILDS.map(async (build) => [build, await hero(build, size)])));
  const sha = createHash("sha256").update(readFileSync(shots["column-a"].file)).digest("hex");
  say(`     column A drawn again at ${size.width}: sha256 ${sha}`);
  const twice = await pixels(shots.pr, await hero("pr", size, "-again"));
  say(`     control at ${size.width}: the branch drawn twice, away from those two: ${twice.outside} pixels differ, and ${twice.faint} by 1 of 255`);
  const same = await pixels(shots.pr, shots["column-a-now"]);
  check(same.outside === 0 && same.all > 0, `hero at ${size.width}, the branch against column A with the new label and note: ${same.all} pixels differ, ${same.outside} of them away from the word "people" and the underline, and ${same.faint} by 1 of 255${same.outside ? `, between ${same.left},${same.top} and ${same.right},${same.bottom}, at most ${same.most} of 255 apart` : ""}`);
  const control = await pixels(shots.pr, shots.main);
  check(control.outside > 0, `control at ${size.width}: against main, ${control.outside} pixels differ away from those two`);
}

/** One part of a page, the way it is after its fade-in. The window is tall enough to hold it, so nothing is laid out again. */
async function part(build, size, name, find, path = "/", prepare = async () => {}) {
  const { page, close } = await open(build, { ...size, height: 1700 }, path);
  await prepare(page);
  const scroll = () => page.evaluate((f) => window.scrollTo({ top: new Function(`return ${f}`)().getBoundingClientRect().top + scrollY - 110, behavior: "instant" }), find);
  await scroll();
  await page.waitForTimeout(1500);
  await scroll();
  await page.waitForTimeout(500);
  const { x, y, width, height } = await page.evaluate((f) => new Function(`return ${f}`)().getBoundingClientRect().toJSON(), find);
  if (y + height > 1700) throw new Error(`${name} ${build} ${size.width}: ${height} high, not all of it is in the window`);
  const file = `out/${name}-${build}-${size.width}.png`;
  await page.screenshot({ path: file, clip: { x, y, width, height } });
  return { page, close, file };
}
const DOWNLOAD = 'document.querySelector("#download")';

async function download(size) {
  const [, { page, close }] = await Promise.all([part("main", size, "download", DOWNLOAD).then((p) => p.close()), part("pr", size, "download", DOWNLOAD)]);
  say(`     download at ${size.width}: ${await page.evaluate(() => [...document.querySelectorAll("#download h2, #download p, #download a")].map((e) => e.textContent.trim()).join(" | "))}`);
  const code = page.locator('img[src="/iphone-qr.svg"]');
  check((await code.isVisible()) === !size.phone, `the code at ${size.width}${size.phone ? ", a phone," : ""} is ${size.phone ? "not shown" : "shown"}`);
  if (!size.phone) {
    const png = (await code.screenshot()).toString("base64");
    const { data, width, height } = await page.evaluate(async (source) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob());
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
      canvas.drawImage(bitmap, 0, 0);
      return { data: [...canvas.getImageData(0, 0, bitmap.width, bitmap.height).data], width: bitmap.width, height: bitmap.height };
    }, png);
    const read = jsQR(Uint8ClampedArray.from(data), width, height)?.data;
    const button = await page.locator('#download a[href^="https"]').first().getAttribute("href");
    check(read === button, `the code at ${size.width}, ${width} by ${height}, read from its pixels, is the button's link: ${read}`);
  }
  await close();
}

async function faq(size) {
  for (const build of ["main", "pr"]) {
    const { close } = await part(build, size, "faq", 'document.querySelector("#faq")', "/", (page) => page.getByRole("button", { name: "Is Blend’n on iPhone and Android?" }).click());
    await close();
  }
  const answer = '(() => { const h = [...document.querySelectorAll("h3")].find((h) => /iPhone and Android/.test(h.textContent)); const r = document.createRange(); r.setStartBefore(h); r.setEndAfter(h.nextElementSibling); return r; })()';
  for (const build of ["main", "pr"]) await (await part(build, size, "help", answer, "/help")).close();
}

/** Everything the page asks for while a visitor scrolls to its end. */
async function asked(build, size) {
  const { page, requests, close } = await open(build, size);
  const end = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < end; y += size.height / 2) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(1000);
  await close();
  const mine = at(build);
  return new Set(requests.filter((u) => !u.startsWith("data:") && !u.startsWith("blob:")).map((u) => (u.startsWith(mine) ? u.slice(mine.length).replace(/-[A-Za-z0-9_-]{8}(\.(?:js|css))/, "$1") : new URL(u).host)));
}
async function requests(size) {
  const [main, pr] = await Promise.all([asked("main", size), asked("pr", size)]);
  const [more, fewer] = [[...pr].filter((u) => !main.has(u)), [...main].filter((u) => !pr.has(u))];
  const wanted = size.phone ? "" : "/iphone-qr.svg";
  check(more.join() === wanted && !fewer.length, `asked for at ${size.width}: ${main.size} files and hosts on main, ${pr.size} on the branch; only on the branch: ${more.join(", ") || "nothing"}; only on main: ${fewer.join(", ") || "nothing"}`);
}

async function fits() {
  for (const width of [320, 360, 375, 390, 640, 768, 1024, 1440]) {
    const { page, close } = await open("pr", { width, height: 900, dpr: 1, phone: width < 768 });
    const wide = await page.evaluate(() => {
      const limit = document.documentElement.clientWidth;
      return { page: document.documentElement.scrollWidth - limit, parts: [...document.querySelectorAll("#hero h1, #hero p, #hero a, #download *")].filter((e) => e.getBoundingClientRect().right > limit + 0.5 && getComputedStyle(e).display !== "none").length };
    });
    check(wide.page <= 0 && !wide.parts, `at ${width} nothing is wider than the window`);
    if (width >= 768) {
      const gap = await page.evaluate(() => {
        const menu = document.querySelector("nav[aria-label=Primary]").getBoundingClientRect();
        const button = document.querySelector("header a[href*=testflight]").getBoundingClientRect();
        return Math.round(button.left - menu.right);
      });
      check(gap >= 8, `at ${width} the button in the header is ${gap} pixels right of the menu`);
    }
    const note = await rows(page, NOTE);
    check(note.split(" / ").every((row) => row.split(" ").length > 2), `the note at ${width}: ${note}`);
    await close();
  }
}

/** At 390, as the page loads and after: what the window shows, how wide the page is, and what reaches past the edge. */
async function edges(build) {
  const seen = new Map();
  await Promise.all([...Array(6)].map(async () => {
    const { page, close } = await open(build, PHONE, "/", true);
    for (const wait of [0, 300, 3000]) {
      await page.waitForTimeout(wait);
      const state = await page.evaluate(() => {
        const { clientWidth, scrollWidth } = document.documentElement;
        const past = [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > clientWidth + 0.5 && !e.closest("[class*=overflow-]"));
        return JSON.stringify({ window: innerWidth, shown: clientWidth, page: scrollWidth, past: past.slice(0, 3).map((e) => `${e.localName}${e.id && `#${e.id}`}`).join(" ") });
      });
      seen.set(state, (seen.get(state) ?? 0) + 1);
    }
    await close();
  }));
  say(`     edges, ${build} at 390, 18 looks: ${[...seen].map(([state, n]) => `${n} times ${state}`).join("; ")}`);
  return Math.max(...[...seen.keys()].map((state) => JSON.parse(state)).map((s) => s.page - s.shown));
}

async function sheet(name, items, dpr = 1) {
  const figures = items.map(([title, file, width]) => `<figure style="width:${width}px"><figcaption>${title}</figcaption><img width="${width}" src="data:image/png;base64,${readFileSync(file).toString("base64")}"></figure>`);
  const page = await browser.newPage({ deviceScaleFactor: dpr, viewport: { width: 400, height: 400 } });
  await page.setContent(`<!doctype html><style>body{margin:0;padding:30px;background:#d9d6d2;font:600 18px/26px system-ui,sans-serif;color:#111;display:flex;gap:30px;align-items:flex-start;width:max-content}figure{margin:0}figcaption{min-height:56px}img{display:block}</style>${figures.join("")}`);
  await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())));
  await page.locator("body").screenshot({ path: `out/${name}.png` });
  await page.close();
}

try {
  await Promise.all([heroes(PHONE), heroes(DESKTOP)]);
  await Promise.all([download(PHONE), download(DESKTOP)]);
  const [today, branch] = [await edges("main"), await edges("pr")];
  check(branch <= today, `at 390 the page is at most ${branch} pixels wider than what the window shows, on main ${today}`);
  if (!MAC) {
    await Promise.all([download(ON_ITS_SIDE), download(NARROW), download(TABLET), faq(PHONE), faq(DESKTOP)]);
    await Promise.all([requests(PHONE), requests(ON_ITS_SIDE), requests(DESKTOP), fits()]);
  }
  await sheet("sheet-hero-390", [["Column A, as on the board", "out/hero-column-a-390.png", 390], ["The branch", "out/hero-pr-390.png", 390]], 2);
  await sheet("sheet-hero-1440", [["Column A, as on the board", "out/hero-column-a-1440.png", 1440], ["The branch", "out/hero-pr-1440.png", 1440]]);
  await sheet("sheet-download", (MAC ? [390, 1440] : [390, 700, 768, 1440]).flatMap((w) => ["main", "pr"].map((b) => [`${b === "pr" ? "The branch" : "Today"}, ${w}`, `out/download-${b}-${w}.png`, w])));
  if (!MAC) await sheet("sheet-faq-help", [390, 1440].flatMap((w) => ["faq", "help"].flatMap((p) => ["main", "pr"].map((b) => [`${b === "pr" ? "The branch" : "Today"}, ${p}, ${w}`, `out/${p}-${b}-${w}.png`, w]))));
} finally {
  writeFileSync("out/look.txt", report.join("\n") + "\n");
  console.log(report.join("\n"));
  await browser.close();
  for (const server of servers) server.close();
}
if (failures.length) process.exitCode = 1;
