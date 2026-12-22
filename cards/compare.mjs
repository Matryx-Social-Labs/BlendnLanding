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

/**
 * The strip beside a cover is the cover itself, 670 px square, with blur(24px) brightness(0.45). Work both out here, once on
 * the stored values (as a browser does for these two) and once on linear light, and see which one each side drew.
 */
async function strip(name, a, b) {
  const [SIZE, SIGMA] = [670, 24];
  const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const stored = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  const kernel = Array.from({ length: 6 * SIGMA + 1 }, (_, i) => Math.exp(-((i - 3 * SIGMA) ** 2) / (2 * SIGMA ** 2)));
  const total = kernel.reduce((x, y) => x + y);
  const tall = name.includes("tall");
  const photo = await sharp(`covers/${tall ? "tall" : "wide"}.jpg`).resize(SIZE, SIZE, { fit: "cover" }).removeAlpha().raw().toBuffer();
  const blur = (plane, step) => plane.map((_, p) => {
    const [x, y] = [Math.floor(p / 3) % SIZE, Math.floor(p / 3 / SIZE)];
    const at = step === 3 ? x : y;
    let sum = 0;
    for (let k = -3 * SIGMA; k <= 3 * SIGMA; k++) sum += kernel[k + 3 * SIGMA] * plane[p + (Math.min(SIZE - 1, Math.max(0, at + k)) - at) * step];
    return sum / total;
  });
  const drawn = (to, back) => blur(blur(Float32Array.from(photo, (v) => to(v / 255)), 3), SIZE * 3).map((v) => back(0.45 * v) * 255);
  const ways = { "stored values": drawn((v) => v, (v) => v), "linear light": drawn(linear, stored) };
  for (const [side, data] of [["before", a], ["after", b]]) {
    const off = Object.entries(ways).map(([way, plane]) => {
      let [n, sum] = [0, 0];
      for (let i = 60; i < 100; i++) // the middle of the strip, away from its soft edges
        for (let j = 100; j < 530; j++) {
          const [x, y] = tall ? [i, j] : [j, i];
          for (let c = 0; c < 3; c++) (n++), (sum += Math.abs(data[(y * 1200 + 285 + x) * 4 + c] - plane[((y + 20) * SIZE + x + 20) * 3 + c]));
        }
      return `${way} ${(sum / n).toFixed(1)}`;
    });
    console.log(`${name}, blurred strip ${side}: off, of 255, from the one worked out on ${off.join(", on ")}`);
  }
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
  if (name.startsWith("event-cover-") && !name.includes("-png")) await strip(name, a.data, b.data);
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

// A name in another script brings its own small font. A card must look the same whatever was drawn before it: every card,
// drawn in two orders and twice in a row, against the same card alone in a new process.
const differs = (side, name, other = name) => !readFileSync(`cards-out/${side}/${name}`).equals(readFileSync(`cards-out/${side.split("-")[0]}-alone/${other}`));
console.log();
for (const side of ["before", "after"]) {
  if (readdirSync(`cards-out/${side}-alone`).sort().join() !== names.join()) throw new Error(`${side}: not every card was drawn alone`);
  for (const [order, what] of [["", "in the list's order"], ["-again", "in the list's order, the second time"], ["-reversed", "in the opposite order"], ["-reversed-again", "in the opposite order, the second time"]]) {
    const wrong = names.filter((name) => differs(side + order, name));
    if (wrong.length) failed = true;
    console.log(`${side}, ${what}: ${names.length} files, not the same as alone: ${wrong.join(", ") || "none"}`);
  }
}
// The venue's one line is cut at its box. With far more room above and below, the picture has to be the same.
const venues = names.filter((name) => name.startsWith("venue") && name.endsWith(".png"));
const cut = venues.filter((name) => !readFileSync(`cards-out/after/${name}`).equals(readFileSync(`cards-out/room/${name}`)));
if (cut.length) failed = true;
console.log(`\nletters cut above or below on the venue's one line, ${venues.length} cards: ${cut.join(", ") || "none"}`);
const tight = venues.filter((name) => !readFileSync(`cards-out/tight/${name}`).equals(readFileSync(`cards-out/room/${name}`)));
if (!tight.length) throw new Error("the check does not see a line that is cut");
console.log(`control: with no room to spare it sees ${tight.length} cards with cut letters`);

if (!differs("after", "venue-kannada.png", "venue-hindi.png")) throw new Error("the check does not see a different card");
process.exitCode = failed ? 1 : 0;
