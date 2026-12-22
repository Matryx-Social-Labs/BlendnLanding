// The cards before and after, pixel by pixel, and a sheet to look at: before, after, and where they differ.
import { createRequire } from "node:module";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
const sharp = createRequire(resolve("main/package.json"))("sharp");
const SEEN = 24; // of 255: a smaller step in one pixel is not visible
const [W, H] = [600, 315];
let failed = false;

const names = readdirSync("cards-out/before").sort();
if (names.join() !== readdirSync("cards-out/after").sort().join()) throw new Error("not the same cards on both sides");
for (const side of ["before", "after"])
  for (const name of names)
    if (!readFileSync(`cards-out/${side}/${name}`).equals(readFileSync(`cards-out/${side}-deployed/${name}`))) (failed = true), console.log(`${side}, ${name}: drawn differently from the deployed files`);
console.log(`${names.length} files a side; drawn again from only the files a deploy carries: ${failed ? "DIFFERENT, see above" : "the same bytes"}\n`);

for (const name of names.filter((n) => n.endsWith(".txt"))) {
  const [before, after] = ["before", "after"].map((side) => readFileSync(`cards-out/${side}/${name}`, "utf8"));
  if (before !== after) (failed = true), console.log(`${name}: answer changed\n${before}\n${after}`);
}
console.log("status and headers of every answer, the two fallbacks' address included: " + (failed ? "see above" : "the same") + "\n");

/** The blurred copy beside a cover has brightness(0.45). Is the new one that share of the light, and the old one the same share taken in linear light? */
function strip(name, a, b) {
  const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const back = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  let [n, before, after, off] = [0, 0, 0, 0];
  const tall = name.includes("tall");
  for (let i = 60; i < 100; i++) // the middle of the strip, away from its soft edges
    for (let j = 100; j < 530; j++) {
      const p = ((tall ? j : i) * 1200 + 285 + (tall ? i : j)) * 4;
      for (let c = 0; c < 3; c++) {
        const told = back(0.45 * linear(Math.min(1, b[p + c] / 255 / 0.45))) * 255;
        [n, before, after, off] = [n + 1, before + a[p + c], after + b[p + c], off + Math.abs(told - a[p + c])];
      }
    }
  console.log(`${name}: strip before ${(before / n).toFixed(1)}, after ${(after / n).toFixed(1)} of 255; "the old one took 0.45 in linear light" is off by ${(off / n).toFixed(1)} on average`);
}

await mkdir("out/cards", { recursive: true });
const rows = [];
for (const name of names.filter((n) => n.endsWith(".png"))) {
  const files = ["before", "after"].map((side) => `cards-out/${side}/${name}`);
  const [a, b] = await Promise.all(files.map((file) => sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
  if (a.info.width !== 1200 || a.info.height !== 630 || b.info.width !== 1200 || b.info.height !== 630) throw new Error(`${name}: not 1200x630`);
  const marks = Buffer.alloc(1200 * 630 * 3);
  let [any, seen, worst] = [0, 0, 0];
  let [left, top, right, bottom] = [1200, 630, -1, -1];
  for (let i = 0; i < 1200 * 630; i++) {
    const step = Math.max(...[0, 1, 2, 3].map((c) => Math.abs(a.data[i * 4 + c] - b.data[i * 4 + c])));
    any += step > 0;
    worst = Math.max(worst, step);
    if (step <= SEEN) continue;
    seen++;
    const [x, y] = [i % 1200, Math.floor(i / 1200)];
    [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
    marks.fill(255, i * 3, i * 3 + 3);
  }
  // A blank picture has one colour; every card has text, the mark and its soft edges.
  for (const [i, { data }] of [a, b].entries()) {
    const colours = new Set();
    for (let p = 0; p < data.length; p += 4) colours.add(data.readUInt32LE(p));
    if (colours.size < 100) (failed = true), console.log(`${files[i]}: only ${colours.size} colours, so nothing much is drawn`);
  }
  if (name.startsWith("event-cover-") && !name.includes("png")) strip(name, a.data, b.data);
  const sizes = files.map((file) => readFileSync(file).length);
  console.log(`${name.replace(".png", "").padEnd(28)} ${String(sizes[0]).padStart(7)} -> ${String(sizes[1]).padStart(7)} bytes; pixels changed at all ${any}, by more than ${SEEN}: ${seen}, largest step ${worst}${seen ? `, inside ${left},${top} to ${right},${bottom}` : ""}`);
  const small = (input) => sharp(input).resize(W, H).png().toBuffer();
  const label = Buffer.from(`<svg width="1860" height="30"><text x="0" y="21" font-family="DejaVu Sans" font-size="17">${name.replace(".png", "")}: before, after, where they differ</text></svg>`);
  rows.push([label, await small(files[0]), await small(files[1]), await sharp(marks, { raw: { width: 1200, height: 630, channels: 3 } }).resize(W, H, { kernel: "nearest" }).png().toBuffer()]);
  for (const [i, side] of ["before", "after"].entries()) await sharp(files[i]).toFile(`out/cards/${name.replace(".png", "")}-${side}.png`);
}
const PER_SHEET = 5;
for (let s = 0; s * PER_SHEET < rows.length; s++) {
  const part = rows.slice(s * PER_SHEET, (s + 1) * PER_SHEET);
  await sharp({ create: { width: 1860, height: part.length * (H + 45) + 15, channels: 3, background: "#e9e7e4" } })
    .composite(part.flatMap(([label, ...pictures], r) => [{ input: label, left: 15, top: r * (H + 45) + 10 }, ...pictures.map((input, i) => ({ input, left: 15 + i * (W + 15), top: r * (H + 45) + 40 }))]))
    .png().toFile(`out/sheet-${s + 1}.png`);
}

// The venue's one line of type and place, with two ways to keep part of a long city.
const sides = ["before", "after", "nowrap", "break-all"].filter((side) => existsSync(`cards-out/${side}`));
if (sides.length > 2) {
  const parts = [];
  for (const [r, name] of names.filter((n) => n.startsWith("venue") && n.endsWith(".png")).entries())
    for (const [i, side] of sides.entries()) parts.push({ input: await sharp(`cards-out/${side}/${name}`).extract({ left: 285, top: 150, width: 700, height: 400 }).resize(455, 260).png().toBuffer(), left: 15 + i * 465, top: 45 + r * 270 });
  const head = Buffer.from(`<svg width="1860" height="30">${sides.map((side, i) => `<text x="${15 + i * 465}" y="21" font-family="DejaVu Sans" font-size="17">${side}</text>`).join("")}</svg>`);
  await sharp({ create: { width: 1875, height: 45 + (parts.length / sides.length) * 270, channels: 3, background: "#e9e7e4" } }).composite([{ input: head, left: 0, top: 8 }, ...parts]).png().toFile("out/one-line.png");
  for (const side of sides.slice(2)) {
    const same = names.filter((n) => n.endsWith(".png") && readFileSync(`cards-out/after/${n}`).equals(readFileSync(`cards-out/${side}/${n}`)));
    console.log(`${side}: differs from the branch as it is in ${names.filter((n) => n.endsWith(".png") && !same.includes(n)).join(", ") || "nothing"}`);
  }
}
process.exitCode = failed ? 1 : 0;
