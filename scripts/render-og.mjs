// Renders the site's raster images from their sources in this repo:
//
//   public/og/<image>            a page's share card            <- design/og/cards.html#og-page, with the page's
//                                (og-default, og-invite, …)        text, for each page in src/lib/pageMeta.ts
//   public/og/og-beta.png        share card for the iOS beta    <- design/og/cards.html#og-beta
//   public/favicon.ico           16/32/48 px                    <- public/favicon.svg
//   public/brand/lockup-dark.png  email logo for light grounds  <- public/brand/blendn-lockup.svg
//   public/brand/lockup-white.png email logo for dark grounds   <- public/brand/blendn-lockup-dark.svg
//     (the design's names: "dark" is the wordmark's colour; the SVGs are named for the ground)
//
//   node scripts/render-og.mjs
//
// The event card is per event, so it is rendered on demand and never written to public/:
//
//   node scripts/render-og.mjs --event '{"title":"…","when":"Sat 12 Oct · 7:00 pm","venue":"…","city":"…"}' \
//     --photo path/to/photo.jpg [--out og-event.jpg]
//
// It drives Playwright's Chromium. Playwright is not a dependency of the site:
// have it in node_modules (npm i --no-save playwright) or point PLAYWRIGHT_MODULE
// at an installed copy, plus `npx playwright install chromium` once.
// Needs Node 22.18+, which reads pageMeta.ts as it is, and the network: the cards
// load Satoshi from Fontshare, as the site does, and the script refuses to write a
// card set in a fallback font, or with text outside the 1080x520 safe area.
import { createRequire } from "node:module";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { deflateSync, inflateSync } from "node:zlib";
import { PAGES } from "../src/lib/pageMeta.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const at = (path) => resolve(ROOT, path);
const fileUrl = (path) => pathToFileURL(at(path)).href;

const CARDS = "design/og/cards.html";
const CARD = { width: 1200, height: 630 };
const SAFE = { left: 60, top: 55, right: 1140, bottom: 575 };
const FONTS = ["500 20px Brockmann", "400 20px Satoshi", "500 20px Satoshi", "700 20px Satoshi"];
const FAVICON_SIZES = [16, 32, 48];
const EMAIL_LOGO_HEIGHT = 72; // 2x of the 36 px it is shown at
const EVENT_FIELDS = ["title", "when", "venue", "city"];

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  const specifier = process.env.PLAYWRIGHT_MODULE || "playwright";
  try {
    return require(specifier);
  } catch {
    throw new Error(
      `Cannot load "${specifier}". Run \`npm i --no-save playwright\` or set PLAYWRIGHT_MODULE to an installed playwright package.`,
    );
  }
}

function write(path, buffer) {
  mkdirSync(dirname(at(path)), { recursive: true });
  writeFileSync(at(path), buffer);
  console.log(`wrote ${path} (${buffer.length} bytes)`);
}

/** Opens the card page with only `id` showing, fonts loaded, and `prepare` applied to it. */
async function openCard(browser, id, prepare) {
  const page = await browser.newPage({ viewport: CARD });
  await page.goto(fileUrl(CARDS), { waitUntil: "networkidle" });
  if (prepare) await page.evaluate(prepare.fn, prepare.arg);
  const problem = await page.evaluate(
    async ({ id, fonts, safe }) => {
      await Promise.all(fonts.map((font) => document.fonts.load(font)));
      await Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
      // document.fonts.check() says yes to a family nobody declared, so look for the loaded faces themselves.
      const loaded = [...document.fonts].filter((f) => f.status === "loaded").map((f) => `${f.weight} ${f.family.replace(/"/g, "")}`);
      const missing = fonts.filter((font) => !loaded.includes(font.replace(" 20px", "")));
      if (missing.length) return `fonts did not load: ${missing.join(", ")}`;
      const card = document.getElementById(id);
      const origin = card.getBoundingClientRect();
      for (const el of card.querySelectorAll(".logo, .h, .sub, .url, .pill")) {
        const r = el.getBoundingClientRect();
        const box = { left: r.left - origin.left, top: r.top - origin.top, right: r.right - origin.left, bottom: r.bottom - origin.top };
        if (box.left < safe.left || box.top < safe.top || box.right > safe.right || box.bottom > safe.bottom)
          return `"${el.textContent.trim() || el.className}" leaves the safe area: ${JSON.stringify(box)}`;
      }
      return null;
    },
    { id, fonts: FONTS, safe: SAFE },
  );
  if (problem) throw new Error(`#${id}: ${problem}; not writing it`);
  return page;
}

async function renderCard(browser, id, out) {
  const page = await openCard(browser, id);
  write(out, recompressed(await page.locator(`#${id}`).screenshot()));
  await page.close();
}

/** A page's card: the #og-page template with the page's headline and subline. */
async function renderPage(browser, { card, image }) {
  const fill = ({ headline, subline }) => {
    document.getElementById("og-page-headline").textContent = headline;
    document.getElementById("og-page-subline").textContent = subline;
  };
  const page = await openCard(browser, "og-page", { fn: fill, arg: card });
  write(`public/og/${image}`, recompressed(await page.locator("#og-page").screenshot()));
  await page.close();
}

/** The event card: its text set from `event` (as text, never markup) and its photo from `photo`. */
async function renderEvent(browser, event, photo, out) {
  const fill = ({ event, photoUrl }) => {
    document.getElementById("og-event-title").textContent = event.title;
    const meta = document.getElementById("og-event-meta");
    meta.replaceChildren();
    ["when", "venue", "city"].filter((key) => event[key]).forEach((key, i) => {
      if (i) {
        const dot = document.createElement("span");
        dot.className = "dot";
        dot.textContent = "·";
        meta.append(" ", dot, " ");
      }
      meta.append(event[key]);
    });
    const img = document.getElementById("og-event-photo");
    if (photoUrl) {
      img.src = photoUrl;
      img.hidden = false;
    }
  };
  const photoUrl = photo ? pathToFileURL(resolve(photo)).href : null;
  const page = await openCard(browser, "og-event", { fn: fill, arg: { event, photoUrl } });
  const jpeg = /\.jpe?g$/i.test(out);
  const image = await page.locator("#og-event").screenshot(jpeg ? { type: "jpeg", quality: 85 } : {});
  mkdirSync(dirname(resolve(out)), { recursive: true });
  const bytes = jpeg ? image : recompressed(image);
  writeFileSync(resolve(out), bytes);
  console.log(`wrote ${out} (${bytes.length} bytes)`);
  await page.close();
}

/** The --event JSON: a non-empty title and, optionally, when/venue/city; all strings, nothing else. */
function parseEvent(json) {
  let event;
  try {
    event = JSON.parse(json);
  } catch (error) {
    throw new Error(`--event is not JSON: ${error.message}`);
  }
  if (!event || typeof event !== "object" || Array.isArray(event)) throw new Error("--event must be a JSON object");
  const unknown = Object.keys(event).filter((key) => !EVENT_FIELDS.includes(key));
  if (unknown.length) throw new Error(`--event has unknown fields: ${unknown.join(", ")} (expected ${EVENT_FIELDS.join(", ")})`);
  for (const [key, value] of Object.entries(event))
    if (typeof value !== "string") throw new Error(`--event field "${key}" must be a string`);
  if (!event.title?.trim()) throw new Error('--event needs a "title"');
  return event;
}

/** An SVG file at a given height, its width following its viewBox, on a transparent ground. */
async function renderSvg(browser, svgPath, height) {
  const page = await browser.newPage({ viewport: { width: height, height } });
  await page.goto(fileUrl(svgPath));
  const { width: vbWidth, height: vbHeight } = await page.evaluate(() => {
    const { width, height } = document.documentElement.viewBox.baseVal;
    return { width, height };
  });
  await page.setViewportSize({ width: Math.round((height * vbWidth) / vbHeight), height });
  const png = await page.screenshot({ omitBackground: true });
  await page.close();
  return png;
}

/**
 * Chromium writes PNGs with fast compression: a card came out at 365 KB. Re-deflating the
 * same pixel data at level 9 halves that, which keeps it under the ~300 KB WhatsApp is
 * reported to refuse previews above. Lossless: only the zlib stream changes.
 */
function recompressed(png) {
  const chunks = [];
  for (let offset = 8; offset < png.length; ) {
    const length = png.readUInt32BE(offset);
    chunks.push({ type: png.toString("ascii", offset + 4, offset + 8), data: png.subarray(offset + 8, offset + 8 + length) });
    offset += 12 + length;
  }
  const pixels = inflateSync(Buffer.concat(chunks.filter((c) => c.type === "IDAT").map((c) => c.data)));
  const firstIdat = chunks.findIndex((c) => c.type === "IDAT");
  const kept = chunks.filter((c) => c.type !== "IDAT");
  kept.splice(firstIdat, 0, { type: "IDAT", data: deflateSync(pixels, { level: 9, memLevel: 9 }) });
  const chunk = ({ type, data }) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(data.length, 0);
    head.write(type, 4, "ascii");
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
    return Buffer.concat([head, data, crc]);
  };
  return Buffer.concat([png.subarray(0, 8), ...kept.map(chunk)]);
}

// node:zlib only has crc32 from Node 22; package.json promises 18, so the PNG chunk CRC is here.
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** An .ico is a 6-byte header, a 16-byte entry per image, then the images; PNG entries are allowed. */
function ico(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, png }) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size % 256, 0);
    entry.writeUInt8(size % 256, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...images.map(({ png }) => png)]);
}

const { values: args } = parseArgs({
  options: { event: { type: "string" }, photo: { type: "string" }, out: { type: "string", default: "og-event.jpg" } },
});
const event = args.event === undefined ? null : parseEvent(args.event);
if (!event && args.photo) throw new Error("--photo goes with --event");
if (args.photo && !existsSync(args.photo)) throw new Error(`--photo ${args.photo} does not exist`);

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
try {
  if (event) {
    await renderEvent(browser, event, args.photo, args.out);
  } else {
    for (const page of PAGES.filter((page) => page.card)) await renderPage(browser, page);
    await renderCard(browser, "og-beta", "public/og/og-beta.png");
    const favicons = [];
    for (const size of FAVICON_SIZES) favicons.push({ size, png: await renderSvg(browser, "public/favicon.svg", size) });
    write("public/favicon.ico", ico(favicons));
    write("public/brand/lockup-dark.png", recompressed(await renderSvg(browser, "public/brand/blendn-lockup.svg", EMAIL_LOGO_HEIGHT)));
    write("public/brand/lockup-white.png", recompressed(await renderSvg(browser, "public/brand/blendn-lockup-dark.svg", EMAIL_LOGO_HEIGHT)));
  }
} finally {
  await browser.close();
}
