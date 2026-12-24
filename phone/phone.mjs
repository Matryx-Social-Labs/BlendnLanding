// The phone in "How it works" on the live site, each step at two widths, beside the company site's pictures of the same
// screens (drawn from the company's own live phone, held at the same moment). Reads only: every request that is not a GET is
// stopped, nothing is typed, no visit is counted. A reading that failed is named. Never ends red.
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const SITE = "https://www.blendn.app";
const WANT = "e55579e4b60905d0d81a02cb39a9c0560fff6004";
const COMPANY = "https://www.matrixsociallabs.com";
const SIZES = {
  390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true },
  1440: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
};
const PLAY_S = 3.2; // a step in the narrow row plays this long
const SETTLE_MS = 1500;
const END = 0.985; // the wide column: at 1 the next step is already lit
// name, step, how far the step has played, the company's picture of that moment
const ENDS = [["1-find", 0, END, "pulse"], ["2-check-in", 1, END, "check-in"], ["3-room", 2, END, "room"], ["4-wave-end", 3, END, null]];
const MOMENTS = [["4-wave-a-roster", 3, 0.2, "roster"], ["4-wave-b-waved", 3, 0.52, "waved"], ["4-wave-c-chat", 3, 0.66, "chat"]];
const FIRST_SEEN = ["4-wave-a-first-seen", 3, 0.34, null]; // wide: the step is lit from about a third of it
mkdirSync("out", { recursive: true });

const say = (line) => { console.log(line); appendFileSync("out/report.txt", `${line}\n`); };
const first = (error) => String(error.message).split("\n")[0].slice(0, 200);
const plain = (url) => url.split(/[?#]/)[0].replace(SITE, "").replace(/\/\/[^/]*staging[^/]*/, "//(the API)");
const listed = (all) => (all.length ? `${all.length}: ${[...new Set(all)].join(" | ")}` : "0");
const data = (bytes, type) => `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
const attempt = async (what, run) => { try { say(`  ${what}: ${await run()}`); } catch (error) { say(`  ${what}: NOT MEASURED, ${first(error)}`); } };

const browser = await chromium.launch({ channel: "chromium" });

async function open(size, address, said, clock = false) {
  const context = await browser.newContext({ ...SIZES[size], serviceWorkers: "block" });
  await context.route("**/*", (route) => {
    const request = route.request();
    if (request.method() === "GET" && !/\/_vercel\/|insights/.test(request.url())) return route.continue();
    said.stopped.push(`${request.method()} ${plain(request.url())}`);
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  page.on("pageerror", (error) => said.errors.push(first(error)));
  page.on("console", (message) => message.type() === "error" && !/\/_vercel\/|insights/.test(message.text() + message.location().url) && said.errors.push(`console: ${message.text().slice(0, 200).replace(/\/\/[^/ ]*staging[^/ ]*/g, "//(the API)")}`));
  page.on("response", (answer) => answer.status() >= 400 && said.failed.push(`${answer.status()} ${plain(answer.url())}`));
  page.on("requestfailed", (request) => request.method() === "GET" && !/\/_vercel\/|insights/.test(request.url()) && said.failed.push(`${request.failure()?.errorText} ${plain(request.url())}`));
  if (clock) await page.clock.install();
  await page.goto(address, { waitUntil: "load", timeout: 45_000 });
  await page.waitForTimeout(SETTLE_MS);
  return page;
}

/** The narrow row: the step's card in the middle of the row, its phone in the middle of the screen. */
const showCard = (page, step) => page.evaluate((i) => {
  const card = document.querySelector(`#how-it-works li[data-step="${i}"]`);
  card.scrollIntoView({ block: "start", inline: "center", behavior: "instant" });
  scrollBy({ top: -110, behavior: "instant" }); // clear of the header
}, step);

/** The wide column: the page scrolled until the step has played this far (LiveSteps: 0 at "start 0.85", 1 at "end 0.5"). */
const scrubTo = (page, step, share) => page.evaluate(([i, at]) => {
  const box = document.querySelector(`#how-it-works li[data-step="${i}"]`).getBoundingClientRect();
  const from = scrollY + box.top - 0.85 * innerHeight;
  const to = scrollY + box.bottom - 0.5 * innerHeight;
  scrollTo({ top: from + at * (to - from), behavior: "instant" });
}, [step, share]);

/** The phone's glass as it stands on the page, and what the page says of itself. */
async function glass(page, step, narrow) {
  const seen = await page.evaluate(([i, own]) => {
    const all = document.querySelectorAll(own ? `#how-it-works li[data-step="${i}"] .lp-screen` : "#how-it-works .lp-screen");
    if (all.length !== 1) throw new Error(`${all.length} phones, 1 expected`);
    const { x, y, width, height } = all[0].getBoundingClientRect();
    const lit = [...document.querySelectorAll("#how-it-works ol > li[aria-current]")].map((li) => Number(li.dataset.step) + 1).join(" and ");
    return { clip: { x, y, width, height }, lit, inside: y >= 0 && y + height <= innerHeight };
  }, [step, narrow]);
  return { png: await page.screenshot({ clip: seen.clip }), words: `step ${seen.lit || "NONE"} lit, glass ${Math.round(seen.clip.width)}x${Math.round(seen.clip.height)} px, ${seen.inside ? "whole on the screen" : "NOT WHOLE ON THE SCREEN"}` };
}

/** Every face's own colours and round edge are asked for by id: is each id there, once, in the same drawing? */
const ids = (page) => page.evaluate(() => {
  const faces = [...document.querySelectorAll("#how-it-works g[clip-path]")];
  const asked = faces.flatMap((g) => [g.getAttribute("clip-path"), g.querySelector('circle[fill^="url"]')?.getAttribute("fill") ?? "none"].map((text) => [g.closest("svg"), text.replace(/^url\(#|\)$/g, "")]));
  const missing = asked.filter(([svg, id]) => !svg.querySelector(`[id="${id}"]`)).map(([, id]) => id);
  const count = Map.groupBy([...document.querySelectorAll("[id]")].map((el) => el.id), (id) => id);
  const twice = [...count].filter(([, all]) => all.length > 1).map(([id, all]) => `${id} x${all.length}`);
  return `${faces.length} faces, ids asked for ${asked.length} (such as ${asked.slice(0, 2).map(([, id]) => id).join(" and ") || "none"}), missing from their own drawing ${missing.length}${missing.length ? ` (${missing.slice(0, 4).join(", ")})` : ""}; ids that stand twice on the page: ${twice.join(", ") || "none"}`;
});
/** The cover's file, as the event's card (step 1) and the pass (step 2) draw it: is it asked for, and does it open? */
const covers = (page) => page.evaluate(async () => {
  const drawn = [...document.querySelectorAll("#how-it-works *")].filter((el) => getComputedStyle(el).backgroundImage.includes("terrace-sessions") || (el.currentSrc ?? "").includes("terrace-sessions"));
  if (!drawn.length) throw new Error("no element draws the cover");
  const url = drawn.map((el) => getComputedStyle(el).backgroundImage.match(/url\("([^"]*terrace-sessions[^"]*)"\)/)?.[1] ?? el.currentSrc)[0];
  const img = new Image();
  img.src = url;
  await img.decode();
  return `drawn by ${drawn.length} elements, ${new URL(url).pathname}, ${img.naturalWidth}x${img.naturalHeight}`;
});
const face = async (page, step, narrow, name) => {
  const box = await page.evaluate(([i, own]) => {
    const all = [...document.querySelectorAll(`#how-it-works ${own ? `li[data-step="${i}"] ` : ""}g[clip-path]`)].map((g) => g.closest("svg"));
    const seen = all.filter((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map((el) => el.getBoundingClientRect()).filter((b) => b.top > 0 && b.bottom < innerHeight);
    if (!seen.length) return null;
    const { x, y, width, height } = seen.sort((a, b) => b.width - a.width)[0];
    return { x: x - 2, y: y - 2, width: width + 4, height: height + 4 };
  }, [step, narrow]);
  if (box) await page.screenshot({ path: `out/face-${name}.png`, clip: box });
};

// The company's pictures, and a page that lays two pictures side by side and measures how far they are from each other.
const pictures = {};
const easel = await (await browser.newContext({ viewport: { width: 1260, height: 930 } })).newPage();
async function beside(png, still, name) {
  await easel.setContent(`<body style="margin:10px;display:flex;gap:10px;font:14px sans-serif">
    <figure style="margin:0"><figcaption>the live site, ${name}</figcaption><img id="a" width="402" height="874" src="${data(png, "image/png")}"></figure>
    <figure style="margin:0"><figcaption>company site, ${still}</figcaption><img id="b" width="402" height="874" src="${pictures[still]}"></figure>
    <figure style="margin:0"><figcaption>where they differ</figcaption><canvas id="c" width="402" height="874"></canvas></figure>`);
  const words = await easel.evaluate(async () => {
    const [a, b] = await Promise.all(["a", "b"].map(async (id) => {
      const img = document.getElementById(id);
      await img.decode();
      const ctx = new OffscreenCanvas(402, 874).getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, 402, 874);
      return ctx.getImageData(0, 0, 402, 874);
    }));
    const out = new ImageData(402, 874);
    let sum = 0;
    let far = 0;
    for (let i = 0; i < a.data.length; i += 4) {
      const d = Math.max(...[0, 1, 2].map((c) => Math.abs(a.data[i + c] - b.data[i + c])));
      sum += d;
      far += d > 48;
      out.data.set([d, d, d, 255], i);
    }
    document.getElementById("c").getContext("2d").putImageData(out, 0, 0);
    const n = a.data.length / 4;
    return `mean difference ${(sum / n).toFixed(1)} of 255, points more than 48 apart ${((100 * far) / n).toFixed(1)}%`;
  });
  await easel.screenshot({ path: `out/pair-${name}.png` });
  return words;
}

const shots = []; // [name, png, still], laid side by side once every phone has been seen
const keep = (name, png, still) => { writeFileSync(`out/${name}.png`, png); if (still) shots.push([name, png, still]); };
const report = (title, said) => {
  say(`  ${title}: page errors ${listed(said.errors)}`);
  say(`  ${title}: failed requests ${listed(said.failed)}`);
  say(`  ${title}: requests stopped by this job ${listed(said.stopped)}`);
};
const blank = () => ({ errors: [], failed: [], stopped: [] });

async function wide() {
  const said = blank();
  await attempt("1440", async () => {
    const page = await open(1440, `${SITE}/`, said);
    await scrubTo(page, 0, 0.2);
    await page.locator("#how-it-works .lp-screen").waitFor();
    await page.waitForTimeout(3000); // the fonts and the map
    for (const [name, step, share, still] of [...ENDS.slice(0, 3), FIRST_SEEN, ...MOMENTS.slice(1), ENDS[3]]) {
      await attempt(`1440, ${name}, played to ${share}`, async () => {
        await scrubTo(page, step, share);
        await page.waitForTimeout(SETTLE_MS + (step ? 0 : 2500)); // the map's tiles
        const { png, words } = await glass(page, step, false);
        keep(`1440-${name}`, png, still);
        await page.screenshot({ path: `out/1440-${name}-page.png` });
        if (name.includes("first-seen") || name === "3-room") await face(page, step, false, `1440-${name}`);
        return words;
      });
    }
    await attempt("1440, the ids", () => ids(page));
    await attempt("1440, the cover", () => covers(page));
    return "all seen";
  });
  report("1440", said);
}

async function narrow() {
  const said = blank();
  await attempt("390", async () => {
    const page = await open(390, `${SITE}/`, said);
    await showCard(page, 0);
    await page.locator('#how-it-works li[data-step="0"] .lp-screen').waitFor();
    for (const [name, step, , still] of ENDS) {
      await attempt(`390, ${name}, played to its end`, async () => {
        await showCard(page, step);
        await page.waitForTimeout(PLAY_S * 1000 + 2500);
        const { png, words } = await glass(page, step, true);
        keep(`390-${name}`, png, still);
        await page.screenshot({ path: `out/390-${name}-page.png` });
        if (name === "3-room") await face(page, step, true, `390-${name}`);
        return words;
      });
    }
    await attempt("390, the ids", () => ids(page));
    await attempt("390, the cover", () => covers(page));
    return "all seen";
  });
  report("390", said);
}

// Moments inside the wave step at 390: the page's own clock is held, the step replayed, and the clock moved on by hand.
async function narrowMoments() {
  const said = blank();
  await attempt("390, the held clock", async () => {
    const page = await open(390, `${SITE}/`, said, true);
    await showCard(page, 3);
    await page.locator('#how-it-works li[data-step="3"] .lp-screen').waitFor();
    await page.waitForTimeout(PLAY_S * 1000 + 1500);
    await page.clock.pauseAt(new Date(Date.now() + 60_000));
    for (const [name, step, share, still] of MOMENTS) {
      await attempt(`390, ${name}, played to ${share}`, async () => {
        await page.locator('#how-it-works li[data-step="3"] button[aria-label^="Replay step"]').tap();
        await page.waitForTimeout(400);
        await page.clock.runFor(Math.round(share * PLAY_S * 1000));
        await page.waitForTimeout(400);
        const { png, words } = await glass(page, step, true);
        keep(`390-${name}`, png, still);
        await page.screenshot({ path: `out/390-${name}-page.png` });
        if (name.includes("roster")) await face(page, step, true, `390-${name}`);
        await page.clock.runFor(PLAY_S * 1000);
        return words;
      });
    }
    return "all seen";
  });
  report("390, the held clock", said);
}

// The company's home page as a visitor sees its phones, at the same widths.
async function company(size) {
  const said = blank();
  await attempt(`company home, ${size}`, async () => {
    const page = await open(size, `${COMPANY}/`, said);
    const windows = page.locator("ol.wall > li");
    const count = await windows.count();
    for (let i = 0; i < count; i++) {
      await windows.nth(i).evaluate((li) => li.querySelector("img").scrollIntoView({ block: "center", behavior: "instant" }));
      await page.waitForTimeout(SETTLE_MS);
      await page.screenshot({ path: `out/company-${size}-${i + 1}.png` });
      if (size === 1440) break; // one row: all three at once
    }
    return `${count} phones, ${(await windows.locator("img").evaluateAll((all) => all.map((img) => `${img.currentSrc.split("/").pop()} ${Math.round(img.getBoundingClientRect().width)} px wide`))).join(", ")}`;
  });
  report(`company home, ${size}`, said);
}

const version = () => fetch(`${SITE}/version.txt`, { cache: "no-store" }).then((r) => r.text()).then((t) => t.trim().slice(0, 60)).then((v) => `${v}${v === WANT ? "" : " (NOT the merge)"}`).catch(first);
say(`live site, version.txt before ${await version()}`);
say(`company site, version.txt ${await fetch(`${COMPANY}/version.txt`, { cache: "no-store" }).then((r) => r.text()).then((t) => t.trim().slice(0, 60)).catch(first)}`);
for (const still of ["pulse", "check-in", "room", "roster", "waved", "chat"]) {
  await attempt(`company picture ${still}`, async () => {
    const answer = await fetch(`${COMPANY}/screens/${still}-640.webp`);
    if (!answer.ok) throw new Error(`answer ${answer.status}`);
    const bytes = Buffer.from(await answer.arrayBuffer());
    pictures[still] = data(bytes, "image/webp");
    return `sha256 ${createHash("sha256").update(bytes).digest("hex")}`;
  });
}
await Promise.all([wide(), narrow(), narrowMoments(), company(390), company(1440)]);
say("\nside by side");
for (const [name, png, still] of shots.sort(([a], [b]) => a.localeCompare(b))) await attempt(`${name} and ${still}`, () => beside(png, still, name));
await browser.close();
say(`\nlive site, version.txt after ${await version()}`);
