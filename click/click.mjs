// Where a page opens on the live site, and whether the brush behind "people" is there after forward: the same walk twice ("one", "two"), at two widths.
// Reads only: every request that is not a GET is stopped, nothing is typed, no visit is counted. Never ends red.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const LIVE = "https://www.blendn.app", WANT = "e55579e4b60905d0d81a02cb39a9c0560fff6004";
const WALKS = ["one", "two"], ROUNDS = 4, LATER_MS = 3000;
const NOWHERE = "/no-such-page-click";
const FAR = 3000;
const SETTLE_MS = 1200;
const LIMIT_MS = 15_000;
mkdirSync("out", { recursive: true });
const first = (error) => String(error.message).split("\n")[0].slice(0, 200);
const listed = (all) => (all.length ? `${all.length}: ${[...new Set(all)].join(" | ")}` : "0");
const HOME = /Meet the people/, PRIVACY = /Privacy policy/i;

const browser = await chromium.launch({ channel: "chromium" });

async function walk(when, site, [width, height, phone]) {
  const lines = [];
  const say = (line) => lines.push(line);
  const short = (url) => url.split(/[?]/)[0].replace(site, "").replace(/\/\/[^/]*staging[^/]*/, "//(the API)");
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone, serviceWorkers: "block" });
  let stopped = 0;
  await context.route("**/*", (route) => (route.request().method() === "GET" && !/\/_vercel\/|insights/.test(route.request().url()) ? route.continue() : (stopped++, route.abort())));
  const page = await context.newPage();
  page.setDefaultTimeout(LIMIT_MS);
  let step = "";
  const [errors, failed, left, analytics, expected] = [[], [], [], [], []];
  // The made-up address answers 404 and the page says so in the console: both are what it should do.
  const file = (list, url, text) => (/\/_vercel\/|insights/.test(url + text) ? analytics : url.endsWith(NOWHERE) || /404 Error: User attempted/.test(text) ? expected : list).push(`[${step}] ${text}`);
  page.on("pageerror", (error) => file(errors, "", first(error)));
  page.on("console", (message) => message.type() === "error" && file(errors, short(message.location().url ?? ""), `console: ${message.text().slice(0, 200)} (${short(message.location().url ?? "")})`));
  page.on("response", (answer) => answer.status() >= 400 && file(failed, short(answer.url()), `${answer.status()} ${short(answer.url())}`));
  page.on("requestfailed", (request) => {
    if (request.method() !== "GET") return;
    const why = request.failure()?.errorText ?? "";
    file(why === "net::ERR_ABORTED" ? left : failed, short(request.url()), `${why} ${short(request.url())}`);
  });
  // The mark goes with the document: still there after a click, the router moved the page and nothing was loaded anew.
  const mark = () => page.evaluate(() => void (window.clicked = true));
  const at = async (path, words, section) => {
    await page.waitForURL(site + path);
    await page.locator("h1").filter({ hasText: words }).waitFor();
    await page.waitForTimeout(SETTLE_MS);
    const { same, y, top } = await page.evaluate((id) => ({ same: window.clicked === true, y: Math.round(scrollY), top: id && Math.round(document.getElementById(id)?.getBoundingClientRect().top) }), section);
    return `${path}, ${y} px down${section ? `, its section ${top} px under the top of the screen` : ""}, ${same ? "same document" : "a new document"}`;
  };
  const press = async (link) => { await link.scrollIntoViewIfNeeded(); await (phone ? link.tap() : link.click()); };
  const logo = () => press(page.locator('header a[aria-label="Blend’n home"]'));
  const inHeader = async (words) => {
    if (!phone) return press(page.locator('nav[aria-label="Primary"] a', { hasText: words }));
    await press(page.locator('header button[aria-label="Open menu"], header button[aria-label="Toggle menu"]').first());
    await page.waitForTimeout(400);
    await press(page.locator("a:visible", { hasText: new RegExp(`^\\s*${words}\\s*$`) }).first());
  };
  const down = async () => { await mark(); await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), FAR); await page.waitForTimeout(300); };
  const farDownPrivacy = async () => { await page.goto(`${site}/privacy`, { waitUntil: "load" }); await at("/privacy", PRIVACY); await down(); return at("/privacy", PRIVACY); };
  // rough-notation draws the brush as an svg beside the word: how many strokes it has, and how many are still being drawn.
  const brush = () => page.evaluate(() => {
    const word = [...document.querySelectorAll("h1 span.relative")].find((span) => span.textContent.trim() === "people");
    const strokes = [...(word?.querySelectorAll("svg path") ?? [])];
    const open = strokes.filter((path) => Math.abs(parseFloat(getComputedStyle(path).strokeDashoffset) || 0) > 0.5).length;
    return `brush ${!word ? "NOT MEASURED, the word was not found" : strokes.length === 0 ? "MISSING, 0 strokes" : `${strokes.length} strokes, ${open} not yet drawn to the end`}`;
  });
  const steps = [
    ["far down Privacy", farDownPrivacy],
    ["THE LOGO FROM THERE", async () => { await logo(); return `${await at("/", HOME)}; ${await brush()}`; }],
    ...Array.from({ length: ROUNDS }, (_, n) => [
      [`back to Privacy, ${n + 1}`, async () => { await page.goBack(); return at("/privacy", PRIVACY); }],
      [`FORWARD TO THE HOME PAGE, ${n + 1}`, async () => { await page.goForward(); return `${await at("/", HOME)}; ${await brush()}`; }],
      [`the same ${LATER_MS} ms later, ${n + 1}`, async () => { await page.waitForTimeout(LATER_MS); return brush(); }],
    ]).flat(),
    ["far down Privacy again", farDownPrivacy],
    ["header link How it works", async () => { await inHeader("How it works"); return at("/#how-it-works", HOME, "how-it-works"); }],
  ];
  const seen = {};
  const picture = (i) => `${width}-${when}-${String(i + 1).padStart(2, "0")}.png`;
  for (const [i, [name, run]] of steps.entries()) {
    step = name;
    try {
      seen[name] = `${await run()} [${picture(i)}]`;
    } catch (error) {
      seen[name] = `NOT MEASURED, ${first(error)}; the page is at ${short(page.url())}`;
    }
    await page.screenshot({ path: `out/${picture(i)}`, timeout: LIMIT_MS }).catch((error) => say(`  ${name}: no picture, ${first(error)}`));
  }
  say(`  page errors ${listed(errors)}`);
  say(`  failed requests ${listed(failed)}`);
  say(`  requests the page let go when it was left ${listed(left)}`);
  say(`  apart, the analytics script ${analytics.length}; what the made-up address should give ${expected.length}; requests stopped by this job ${stopped}`);
  await context.close();
  return { seen, lines };
}

const report = [];
const version = () => fetch(`${LIVE}/version.txt`, { cache: "no-store", signal: AbortSignal.timeout(10_000) }).then((r) => r.text()).then((t) => t.trim().slice(0, 60)).then((v) => `${v}${v === WANT ? "" : " (NOT the merge)"}`).catch(first);
report.push(`${LIVE}, version.txt before ${await version()}`);
await Promise.all([[390, 844, true], [1440, 900, false]].map(async (size) => {
  const [one, two] = await Promise.all(WALKS.map((when) => walk(when, LIVE, size)));
  report.push(`\n${size[0]} by ${size[1]}`, ...Object.keys(one.seen).flatMap((name) => [`  ${name}`, `    one: ${one.seen[name]}`, `    two: ${two.seen[name]}`]), "  one", ...one.lines.map((l) => `  ${l}`), "  two", ...two.lines.map((l) => `  ${l}`));
})).catch((error) => report.push(`NOT MEASURED, ${first(error)}`));
await browser.close();
report.push(`\nversion.txt after ${await version()}`);
writeFileSync("out/report.txt", `${report.join("\n")}\n`);
console.log(report.join("\n"));
