// Renders the site's raster images from their sources in this repo:
//
//   public/og/og-default.png            share card for the site       <- design/og/card.html#default
//   public/og/og-invite.png             share card for /f/<token>     <- design/og/card.html#invite
//   public/favicon.ico                  16/32/48 px                   <- public/favicon.svg
//   public/brand/blendn-lockup-dark.png the email header logo, on its <- public/brand/blendn-lockup-dark.svg
//                                       own dark background so dark-mode mail clients cannot hide it
//
//   node scripts/render-og.mjs
//
// It drives Playwright's Chromium. Playwright is not a dependency of the site:
// have it in node_modules (npm i --no-save playwright) or point PLAYWRIGHT_MODULE
// at an installed copy, plus `npx playwright install chromium` once.
// Needs the network: the cards load Satoshi from Fontshare, as the site does, and
// the script refuses to write a card set in a fallback font.
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { deflateSync, inflateSync } from "node:zlib";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const at = (path) => resolve(ROOT, path);
const fileUrl = (path) => pathToFileURL(at(path)).href;

const CARD = { width: 1200, height: 630 };
const FAVICON_SIZES = [16, 32, 48];
const EMAIL_LOGO_HEIGHT = 72; // 2x of the 36 px it is shown at
const EMAIL_LOGO_BACKGROUND = "#231F20"; // the logo sheet's own dark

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

async function renderCard(browser, variant, out) {
  const page = await browser.newPage({ viewport: CARD });
  await page.goto(`${fileUrl("design/og/card.html")}#${variant}`, { waitUntil: "networkidle" });
  const fontLoaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return document.fonts.check("900 84px Satoshi") && document.fonts.check("500 32px Satoshi");
  });
  if (!fontLoaded) throw new Error(`Satoshi did not load for the ${variant} card; not writing ${out}`);
  write(out, recompressed(await page.screenshot({ clip: { x: 0, y: 0, ...CARD } })));
  await page.close();
}

/** An SVG file at a given height, its width following its viewBox. */
async function renderSvg(browser, svgPath, height, background) {
  const page = await browser.newPage({ viewport: { width: height, height } });
  await page.goto(fileUrl(svgPath));
  const { width: vbWidth, height: vbHeight } = await page.evaluate(() => {
    const { width, height } = document.documentElement.viewBox.baseVal;
    return { width, height };
  });
  await page.setViewportSize({ width: Math.round((height * vbWidth) / vbHeight), height });
  if (background) await page.evaluate((colour) => (document.documentElement.style.background = colour), background);
  const png = await page.screenshot({ omitBackground: !background });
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

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
try {
  await renderCard(browser, "default", "public/og/og-default.png");
  await renderCard(browser, "invite", "public/og/og-invite.png");
  const favicons = [];
  for (const size of FAVICON_SIZES) favicons.push({ size, png: await renderSvg(browser, "public/favicon.svg", size) });
  write("public/favicon.ico", ico(favicons));
  write(
    "public/brand/blendn-lockup-dark.png",
    await renderSvg(browser, "public/brand/blendn-lockup-dark.svg", EMAIL_LOGO_HEIGHT, EMAIL_LOGO_BACKGROUND),
  );
} finally {
  await browser.close();
}
