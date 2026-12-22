// PATHS="/a /b" node keys/same.mjs: each page drawn from two builds, main/dist and branch/dist, at 390, 768 and 1440, in Chromium.
import { mkdirSync, writeFileSync } from "node:fs";
import * as playwright from "playwright";
import { fromHere, serve } from "../join/serve.mjs";

const PATHS = (process.env.PATHS ?? "/privacy /terms /help /safety /community-guidelines /delete-account /nowhere").split(" ");
const BUILDS = { main: 8621, branch: 8622 };
mkdirSync("out", { recursive: true });
const servers = await Promise.all(Object.entries(BUILDS).map(([name, port]) => serve(`${process.cwd()}/${name}/dist`, port)));
const browser = await playwright.chromium.launch({ channel: "chromium" });
async function open(build, path, { width, height }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: width < 600 ? 2 : 1, reducedMotion: "reduce", serviceWorkers: "block" });
  await fromHere(context);
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${BUILDS[build]}${path}`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);
  return page;
}
let broken = 0;
// And drawn, at rest: pixel for pixel. One picture of a page is not always the same as the next one of the same page, so
// a page that differs is taken again, both builds, up to four times. It passes only if a picture of each is identical;
// where the first two differed is printed either way.
const { PNG } = await import("pngjs").then((m) => m.default ?? m);
// Where every element is and how it is styled, to the last decimal. The menu is left out: it is not drawn at rest, and has moved.
const measure = async (build, shot) => {
  const page = await open(build, shot.path, { width: shot.width, height: 900 });
  await page.waitForTimeout(1200);
  const all = await page.evaluate(() => [...document.body.querySelectorAll("*")].filter((e) => !e.closest("#mobile-menu, script, style")).map((e) => {
    const { x, y, width, height } = e.getBoundingClientRect();
    const s = getComputedStyle(e);
    return { name: `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""}`, at: [x, y, width, height].join(" "), style: Object.fromEntries([...s].map((k) => [k, s.getPropertyValue(k)])) };
  }));
  await page.context().close();
  return all;
};
const take = async (build, shot) => {
  const page = await open(build, shot.path, { width: shot.width, height: 900 });
  await page.waitForTimeout(1200);
  const png = PNG.sync.read(await page.screenshot({ fullPage: true, animations: "disabled", timeout: 40000 }));
  await page.context().close();
  return png;
};
const apart = (x, y) => {
  if (x.width !== y.width || x.height !== y.height) return { n: -1, where: `${x.width}x${x.height} and ${y.width}x${y.height}` };
  let n = 0, most = 0, [left, top, right, bottom] = [Infinity, Infinity, 0, 0];
  for (let i = 0; i < x.data.length; i += 4) if (x.data.readUInt32LE(i) !== y.data.readUInt32LE(i)) {
    const at = i / 4, [px, py] = [at % x.width, Math.floor(at / x.width)];
    n++; for (let c = 0; c < 4; c++) most = Math.max(most, Math.abs(x.data[i + c] - y.data[i + c]));
    left = Math.min(left, px); right = Math.max(right, px); top = Math.min(top, py); bottom = Math.max(bottom, py);
  }
  return { n, left, top, right, bottom, where: `${n} pixels, by at most ${most} of 255, across ${left} to ${right}, down ${top} to ${bottom} of ${x.height}` };
};
const shots = PATHS.flatMap((path) => [390, 768, 1440].map((width) => ({ path, width })));
await Promise.all([0, 1].map(async () => {
  for (let shot = shots.shift(); shot; shot = shots.shift()) {
    const [mains, branches] = [[], []];
    let same = false, first;
    while (!same && mains.length < 4) {
      const [a, b] = await Promise.all([take("main", shot), take("branch", shot)]);
      mains.push(a); branches.push(b);
      first ??= apart(a, b);
      same = mains.some((m) => branches.some((w) => apart(m, w).n === 0));
    }
    const steady = mains.length < 2 || mains.slice(1).every((m) => apart(mains[0], m).n === 0);
    console.log(`  drawn ${shot.path} at ${shot.width}: ${same ? "not one pixel differs" : "DIFFERS"}${first.n ? ` (first pictures: ${first.where}; ${mains.length} taken; main the same as itself each time: ${steady})` : ""}`);
    if (same) continue;
    // The pictures differ: does anything on the page?
    const [was, is] = await Promise.all([measure("main", shot), measure("branch", shot)]);
    const moved = was.filter((e, i) => e.at !== is[i]?.at || e.name !== is[i]?.name);
    const styles = {};
    was.forEach((e, i) => { for (const k of Object.keys(e.style)) if (is[i] && e.style[k] !== is[i].style[k]) (styles[k] ??= []).push(`${e.name} ${e.style[k]} -> ${is[i].style[k]}`); });
    const nothing = was.length === is.length && moved.length === 0 && Object.keys(styles).every((k) => k.startsWith("outline"));
    console.log(`    ${shot.path} at ${shot.width}: ${was.length} elements on main, ${is.length} on the branch; ${moved.length} in another place or size${moved.length ? ` (${moved.slice(0, 3).map((e) => e.name).join(", ")})` : ""}; styles that differ: ${Object.entries(styles).map(([k, v]) => `${k} on ${v.length} (${[...new Set(v)].slice(0, 2).join("; ")})`).join(", ") || "none"}`);
    const { left, top, right, bottom } = first;
    if (first.n > 0) for (const [build, png] of [["main", mains[0]], ["branch", branches[0]]]) {
      const crop = new PNG({ width: right - left + 41, height: bottom - top + 41 });
      PNG.bitblt(png, crop, Math.max(0, left - 20), Math.max(0, top - 20), Math.min(crop.width, png.width - Math.max(0, left - 20)), Math.min(crop.height, png.height - Math.max(0, top - 20)), 0, 0);
      writeFileSync(`out/differs${shot.path.replace("/", "-")}-${shot.width}-${build}.png`, PNG.sync.write(crop));
    }
    if (!nothing) broken++;
  }
}));
console.log(`\n${broken ? `${broken} pages differ` : "nothing on any page is in another place, size or colour"}`);
await browser.close();
servers.forEach((s) => s.close());
process.exit(0); // it reports; only a job that could not do its work ends red
