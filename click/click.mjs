// Where a page opens: the same walk on the live site ("before") and on a pull request's preview ("after"), at two widths.
// Reads only: every request that is not a GET is stopped, nothing is typed, no visit is counted. Never ends red.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const SITES = { before: "https://www.blendn.app", after: "https://blendn-landing-eh3zsum6v-matrixsociallabs-projects.vercel.app" };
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
  let section = "";
  const steps = [
    ["home opened", async () => { const r = await page.goto(`${site}/`, { waitUntil: "load" }); const seen = await at("/", HOME); await mark(); return `answer ${r.status()}, ${seen}`; }],
    ["footer link Privacy", async () => { await press(page.locator('footer a[href="/privacy"]')); return at("/privacy", PRIVACY); }],
    ["back", async () => { await page.goBack(); return at("/", HOME); }],
    ["forward", async () => { await page.goForward(); return at("/privacy", PRIVACY); }],
    ["far down Privacy", farDownPrivacy],
    ["THE LOGO FROM THERE", async () => { await logo(); return at("/", HOME); }],
    ["back to Privacy, left far down", async () => { await page.goBack(); return at("/privacy", PRIVACY); }],
    ["forward to the home page", async () => { await page.goForward(); return at("/", HOME); }],
    ["far down Privacy again", farDownPrivacy],
    ["header link How it works", async () => { await inHeader("How it works"); return at("/#how-it-works", HOME, "how-it-works"); }],
    ["back to Privacy from that new document", async () => { await page.goBack(); return at("/privacy", PRIVACY); }],
    ["footer link Features", async () => { await press(page.locator('footer a[href="/#features"]')); return at("/#features", HOME, "features"); }],
    ["the address /#faq", async () => { await page.goto("about:blank"); await page.goto(`${site}/#faq`, { waitUntil: "load" }); return at("/#faq", HOME, "faq"); }],
    ["a section inside a policy", async () => {
      await page.goto(`${site}/privacy`, { waitUntil: "load" });
      section = await page.evaluate(() => document.querySelectorAll("main h2[id]")[3]?.id);
      if (!section) throw new Error("no section with an id found");
      await page.goto("about:blank");
      await page.goto(`${site}/privacy#${section}`, { waitUntil: "load" });
      return at(`/privacy#${section}`, PRIVACY, section);
    }],
    ["Privacy reloaded far down", async () => { await farDownPrivacy(); await page.reload({ waitUntil: "load" }); return at("/privacy", PRIVACY); }],
    ["the logo on the home page, far down", async () => { await page.goto(`${site}/`, { waitUntil: "load" }); await at("/", HOME); await down(); await logo(); return at("/", HOME); }],
    ["made-up address", async () => { const r = await page.goto(site + NOWHERE, { waitUntil: "load" }); return `answer ${r.status()}, ${await at(NOWHERE, /Page not found/)}`; }],
  ];
  const seen = {};
  for (const [i, [name, run]] of steps.entries()) {
    step = name;
    try {
      seen[name] = await run();
    } catch (error) {
      seen[name] = `NOT MEASURED, ${first(error)}; the page is at ${short(page.url())}`;
    }
    await page.screenshot({ path: `out/${width}-${when}-${String(i + 1).padStart(2, "0")}.png`, timeout: LIMIT_MS }).catch((error) => say(`  ${name}: no picture, ${first(error)}`));
  }
  say(`  page errors ${listed(errors)}`);
  say(`  failed requests ${listed(failed)}`);
  say(`  requests the page let go when it was left ${listed(left)}`);
  say(`  apart, the analytics script ${analytics.length}; what the made-up address should give ${expected.length}; requests stopped by this job ${stopped}`);
  await context.close();
  return { seen, lines };
}

const report = [];
const version = await fetch(`${SITES.before}/version.txt`, { cache: "no-store", signal: AbortSignal.timeout(10_000) }).then((r) => r.text()).then((t) => t.trim()).catch(first);
report.push(`before: ${SITES.before} at ${version}`, `after: ${SITES.after}`);
await Promise.all([[390, 844, true], [1440, 900, false]].map(async (size) => {
  const [before, after] = await Promise.all(Object.entries(SITES).map(([when, site]) => walk(when, site, size)));
  report.push(`\n${size[0]} by ${size[1]}`, ...Object.keys(before.seen).flatMap((name) => [`  ${name}`, `    before: ${before.seen[name]}`, `    after:  ${after.seen[name]}`]), "  before", ...before.lines.map((l) => `  ${l}`), "  after", ...after.lines.map((l) => `  ${l}`));
})).catch((error) => report.push(`NOT MEASURED, ${first(error)}`));
await browser.close();
writeFileSync("out/report.txt", `${report.join("\n")}\n`);
console.log(report.join("\n"));
