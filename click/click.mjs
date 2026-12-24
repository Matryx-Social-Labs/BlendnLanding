// The site's own links, clicked, here on the preview of pull request 57 at 62f7ac49: home, a policy page by its footer link, back,
// forward, home by the logo, then a made-up address. Reads only: every request that is not a GET is stopped, nothing is typed, no
// visit is counted. Never ends red.
import { appendFileSync, mkdirSync } from "node:fs";
import { chromium } from "playwright";

const SITE = "https://blendn-landing-jwgtgwaoz-matrixsociallabs-projects.vercel.app";
const WANT = "index-BhngnCpw.js"; // a preview has no version.txt: the name of its own script
const NOWHERE = "/no-such-page-click";
const SETTLE_MS = 1200;
const LIMIT_MS = 15_000;
mkdirSync("out", { recursive: true });
const say = (line) => { console.log(line); appendFileSync("out/report.txt", `${line}\n`); };
const first = (error) => String(error.message).split("\n")[0];
const short = (url) => url.split(/[?#]/)[0].replace(SITE, "").replace(/\/\/[^/]*staging[^/]*/, "//(the API)");
const listed = (all) => (all.length ? `${all.length}: ${[...new Set(all)].join(" | ")}` : "0");
const version = () => fetch(`${SITE}/`, { cache: "no-store", signal: AbortSignal.timeout(10_000) }).then((r) => r.text()).then((t) => t.match(/index-[\w-]+\.js/)?.[0]).catch(first);

const before = await version();
say(`script before: ${before}${before === WANT ? "" : " (NOT the one expected)"}`);
const browser = await chromium.launch({ channel: "chromium" });
for (const [width, height, phone] of [[390, 844, true], [1440, 900, false]]) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone, serviceWorkers: "block" });
  let stopped = 0;
  await context.route("**/*", (route) => (route.request().method() === "GET" ? route.continue() : (stopped++, route.abort())));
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
  const at = async (path, words) => {
    await page.waitForURL(SITE + path);
    const h1 = page.locator("h1");
    await h1.filter({ hasText: words }).waitFor();
    await page.waitForTimeout(SETTLE_MS);
    const { same, y } = await page.evaluate(() => ({ same: window.clicked === true, y: Math.round(scrollY) }));
    return `${path}, ${await h1.count()} h1 "${(await h1.first().innerText()).replace(/\s+/g, " ")}", ${y} px down, ${same ? "same document (the router)" : "a new document"}`;
  };
  const press = async (link) => { await link.scrollIntoViewIfNeeded(); await (phone ? link.tap() : link.click()); };
  const HOME = /Meet the people/;
  const steps = [
    ["home", async () => { const r = await page.goto(`${SITE}/`, { waitUntil: "load" }); const seen = await at("/", HOME); await mark(); return `answer ${r.status()}, ${seen}`; }],
    ["footer link Privacy", async () => { await press(page.locator('footer a[href="/privacy"]')); return at("/privacy", /Privacy/i); }],
    ["back", async () => { await page.goBack(); return at("/", HOME); }],
    ["forward", async () => { await page.goForward(); return at("/privacy", /Privacy/i); }],
    ["the logo", async () => { await press(page.locator('header a[aria-label="Blend’n home"]')); return at("/", HOME); }],
    ["far down Privacy", async () => {
      await page.goto(`${SITE}/privacy`, { waitUntil: "load" });
      await at("/privacy", /Privacy/i);
      await mark();
      await page.evaluate(() => scrollTo({ top: 3000, behavior: "instant" }));
      return at("/privacy", /Privacy/i);
    }],
    ["the logo from there", async () => { await press(page.locator('header a[aria-label="Blend’n home"]')); return at("/", HOME); }],
    ["made-up address", async () => { const r = await page.goto(SITE + NOWHERE, { waitUntil: "load" }); return `answer ${r.status()}, ${await at(NOWHERE, /Page not found/)}`; }],
  ];
  say(`\n${width} by ${height}`);
  for (const [name, run] of steps) {
    step = name;
    try {
      say(`  ${name}: OK, ${await run()}`);
    } catch (error) {
      say(`  ${name}: NOT MEASURED, ${first(error)}; the page is at ${short(page.url())}`);
    }
    await page.screenshot({ path: `out/${width}-${steps.findIndex(([n]) => n === name) + 1}.png`, timeout: LIMIT_MS }).catch((error) => say(`  ${name}: no picture, ${first(error)}`));
  }
  say(`  page errors ${listed(errors)}`);
  say(`  failed requests ${listed(failed)}`);
  say(`  requests the page let go when it was left ${listed(left)}`);
  say(`  apart, the analytics script ${listed(analytics)}`);
  say(`  apart, what the made-up address should give ${listed(expected)}`);
  say(`  sending requests stopped by this job ${stopped}`);
  await context.close();
}
await browser.close();
say(`\nscript after: ${await version()}`);
