// The cards before and after, pixel by pixel, and a sheet to look at: before, after, and where they differ.
import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";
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
process.exitCode = failed ? 1 : 0;
