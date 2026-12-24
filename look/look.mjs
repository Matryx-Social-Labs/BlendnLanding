// node look/look.mjs ["<reading>, <size>" ...]: the live home page as a visitor's screen shows it, every reading or the ones asked for.
// Pictures of the screen only, never of the whole page: taking one of those resizes the screen, which can itself change what is drawn.
// Nothing is typed or sent, and the visit counter is refused. A reading that failed is named; the job ends green.
import { mkdirSync } from "node:fs";
import { focused, scrollThrough } from "../drive/page.mjs";

const SITE = "https://www.blendn.app";
const SIZES = {
  "390": { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
  "768": { viewport: { width: 768, height: 1024 } },
  "844x390": { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 }, // a phone held sideways
  "1440": { viewport: { width: 1440, height: 900 } },
};
const NARROW = ["390", "768", "844x390"]; // "How it works" is a row one swipes under 1024 px, a column above
const SETTLE_MS = 1000;
const PLAY_MS = 5000; // a step in the drawn phone plays for 3.2 s
const WORKERS = 5;
// Never called: social pages, the stores and TestFlight.
const NOT_CALLED = /(^|\.)(instagram|facebook|linkedin|x|twitter|tiktok|youtube|threads|whatsapp|t|testflight\.apple|apps\.apple|play\.google)\.(com|net|me)$/;

mkdirSync("out", { recursive: true });
const failed = [];
const refused = new Set(); // what the pages asked for and did not get
const left = new Set(); // anything but a GET that was answered: there should be none
const short = (error) => String(error.message).split("\n")[0].slice(0, 200);
const version = () => fetch(`${SITE}/version.txt`, { cache: "no-store", signal: AbortSignal.timeout(10_000) }).then((r) => r.text()).then((t) => t.trim()).catch((e) => `NOT READ (${short(e)})`);

async function open(browser, size, reducedMotion = "no-preference") {
  const context = await browser.newContext({ ...SIZES[size], reducedMotion, serviceWorkers: "block" });
  await context.route("**/*", (route) => {
    const request = route.request();
    const { host, hostname, pathname } = new URL(request.url());
    if (request.method() === "GET" && !/\/_vercel\/|insights/.test(request.url()) && !NOT_CALLED.test(hostname)) return route.continue();
    refused.add(`${request.method()} ${host}${pathname}`);
    return route.abort();
  });
  context.on("requestfinished", (request) => request.method() !== "GET" && left.add(`${request.method()} ${request.url()}`));
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  await page.goto(SITE, { waitUntil: "load", timeout: 45_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(SETTLE_MS); // hydrated
  return page;
}

const shot = (page, name) => page.screenshot({ path: `out/${name}.png` });
/** Puts the middle of an element at a share of the screen's height: 0 is the top, 1 the bottom. */
const place = (page, selector, share) => page.evaluate(([s, at]) => {
  const box = document.querySelector(s).getBoundingClientRect();
  scrollTo({ top: scrollY + box.y + box.height / 2 - at * innerHeight, behavior: "instant" });
}, [selector, share]);

// The hero's photograph, in the middle of the screen, once it has loaded (15 seconds at most), and again after the whole page has gone by.
async function hero(page, size, tag = "") {
  const said = [];
  for (const [n, when] of ["on arrival", "after the whole page was scrolled"].entries()) {
    if (n) await page.evaluate(scrollThrough);
    await place(page, "#hero img", 0.5);
    const state = await page.evaluate(async () => {
      const img = document.querySelector("#hero img");
      const wait = (ms) => new Promise((done) => setTimeout(done, ms));
      const drawable = await Promise.race([img.decode().then(() => "decoded", (e) => `NOT decoded (${e.message})`), wait(15_000).then(() => "NOT decoded in 15 s")]);
      await wait(1500); // at rest: the photo settles in over half a second
      const box = img.getBoundingClientRect();
      const shell = getComputedStyle(img.closest("picture").parentElement);
      return `complete ${img.complete}, natural width ${img.naturalWidth}, ${img.currentSrc || "NO address"}, ${drawable}; ${Math.round(box.width)}x${Math.round(box.height)} px at ${Math.round(box.x)},${Math.round(box.y)}; opacity ${getComputedStyle(img).opacity}, of its frame ${shell.opacity}, ${img.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ? "visible" : "NOT VISIBLE"}`;
    });
    await shot(page, `hero-${size}${tag}-${n + 1}`);
    said.push(`${when}: ${state}`);
  }
  return said;
}

// Which step of "How it works" is lit when nobody has swiped.
async function steps(page, size) {
  const said = [];
  for (const [n, when] of ["on arrival", "after the whole page was scrolled"].entries()) {
    if (n) await page.evaluate(scrollThrough);
    await place(page, "#how-it-works ol", 0.5);
    for (const [part, ms] of [["a", SETTLE_MS], ["b", PLAY_MS]]) {
      await page.waitForTimeout(ms);
      const lit = await page.evaluate(() => {
        const row = document.querySelector("#how-it-works ol");
        const on = [...row.querySelectorAll("li[aria-current]")].map((li) => Number(li.dataset.step) + 1);
        const inView = [...row.children].map((li) => li.getBoundingClientRect()).map((box, i) => [i + 1, Math.max(0, Math.min(box.right, innerWidth) - Math.max(box.left, 0)) / box.width]).filter(([, share]) => share > 0);
        return `step ${on.join(" and ") || "NONE"} is lit; the row is ${Math.round(row.scrollLeft)} px along; in view ${inView.map(([i, share]) => `${i} (${Math.round(share * 100)}%)`).join(", ")}`;
      });
      await shot(page, `steps-${size}-${n + 1}${part}`);
      said.push(`${when}, ${part === "a" ? "at once" : "once it has played"}: ${lit}`);
    }
  }
  return said;
}

// "What is Blend'n?" is one screen high and pinned; its three cards come by scroll. What of each card's words falls outside the card or the screen.
async function cards(page, size) {
  const said = [];
  for (const [i, along] of [0.05, 0.5, 0.9].entries()) {
    await page.evaluate((share) => {
      const box = document.querySelector("#why-humanoid").parentElement.getBoundingClientRect();
      scrollTo({ top: scrollY + box.y + share * 2 * innerHeight, behavior: "instant" });
    }, along);
    await page.waitForTimeout(1500);
    await shot(page, `cards-${size}-${i + 1}`);
    said.push(await page.evaluate(() => {
      const card = [...document.querySelectorAll("#why-humanoid .humanoid-card")].filter((el) => getComputedStyle(el).opacity > 0.5).at(-1);
      const frame = card.getBoundingClientRect();
      const top = Math.max(0, frame.top);
      const bottom = Math.min(innerHeight, frame.bottom);
      const cut = [...card.querySelectorAll("h3, p, li")].map((el) => [el.getBoundingClientRect(), el.textContent.trim().slice(0, 45)]).filter(([box]) => box.top < top - 1 || box.bottom > bottom + 1);
      return `card "${card.querySelector("h3").textContent.trim()}": ${Math.round(bottom - top)} px of it on the screen; cut: ${cut.map(([box, words]) => `"${words}" (${Math.round(Math.max(top - box.top, 0) + Math.max(box.bottom - bottom, 0))} of ${Math.round(box.height)} px)`).join(", ") || "nothing"}`;
    }));
  }
  return said;
}

// The heading of "In short" low, in the middle and high on the screen, beside the sentence under it.
async function heading(page, size) {
  const said = [];
  for (const share of [0.85, 0.6, 0.35]) {
    await place(page, "#specifications h2", share);
    await page.waitForTimeout(500);
    await shot(page, `heading-${size}-at-${share * 100}`);
    said.push(`at ${share * 100}% of the screen's height: ${await page.evaluate(() => {
      const style = getComputedStyle(document.querySelector("#specifications h2"));
      return style.maskImage === "none" ? "no mask, all its ink" : `inked down to ${style.getPropertyValue("--reveal")} of its height, 18% ink below`;
    })}`);
  }
  return said;
}

// The support address in Safety's first card: a link in its sentence, at rest and with the keyboard's focus. It is looked at, never opened.
async function supportLink(page, size) {
  const link = "#safety li a[href^='mailto:']";
  await place(page, link, 0.5);
  await page.waitForTimeout(1500); // the card fades in
  await shot(page, `support-link-${size}`);
  const said = await page.evaluate((selector) => {
    const el = document.querySelector(selector);
    const style = getComputedStyle(el);
    const card = el.closest("li");
    const chain = []; // from the page down to the link
    for (let up = el; up; up = up.parentElement) chain.unshift(getComputedStyle(up));
    const canvas = document.createElement("canvas").getContext("2d");
    const paint = (colours) => {
      for (const colour of ["white", ...colours]) {
        canvas.fillStyle = colour;
        canvas.fillRect(0, 0, 1, 1);
      }
      return [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const light = (rgb) => rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    const grounds = chain.map((s) => s.backgroundColor);
    const ground = paint(grounds);
    const ink = paint([...grounds, style.color]);
    const [high, low] = [light(ink), light(ground)].sort((a, b) => b - a);
    const ratio = (high + 0.05) / (low + 0.05);
    return [
      `"${el.textContent}" -> ${el.getAttribute("href")}, on ${el.getClientRects().length} row(s), ${el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ? "visible" : "NOT VISIBLE"}; the card "${card.querySelector("h3").textContent}" reads: ${card.querySelector("p").textContent}`,
      `its colour ${style.color}, drawn as ${ink.join(" ")}, on ${ground.join(" ")}: ${ratio.toFixed(2)} to 1, ${ratio >= 4.5 ? "HOLDS" : "DOES NOT HOLD"} (4.5 is asked); opacity all the way up ${chain.reduce((all, s) => all * Number(s.opacity), 1)}; pictures behind it: ${chain.filter((s) => s.backgroundImage !== "none").map((s) => s.backgroundImage.slice(0, 80)).join(" / ") || "none"}`,
      `underline: ${style.textDecorationLine}, ${style.textDecorationStyle}, ${style.textDecorationColor}, thickness ${style.textDecorationThickness}, ${style.textUnderlineOffset} under the words; the sentence around it is ${getComputedStyle(el.parentElement).color}`,
    ];
  }, link);
  // From the top of the section, one press of Tab leads to its first link.
  await page.evaluate(() => {
    const section = document.querySelector("#safety");
    section.tabIndex = -1;
    section.focus({ preventScroll: true });
  });
  await page.keyboard.press("Tab");
  const state = await rest(page);
  const at = await page.evaluate(focused);
  await shot(page, `support-link-${size}-focus`);
  const isLink = await page.evaluate((selector) => document.activeElement === document.querySelector(selector), link);
  return [...said, `one Tab from the top of the section, ${state}: the focus is ${isLink ? "on the link" : `NOT on the link but on "${at?.name}"`}, ${at?.inView ? "in view" : "OUT OF VIEW"}, ${at?.seen ? "nothing over it" : "COVERED"}, ring ${at?.ring || "NONE"}`];
}

/** Reads once the thing with the focus has stood still for half a second, 10 seconds at most: the page glides to it. */
const rest = (page) => page.evaluate(async () => {
  const where = () => { const box = document.activeElement.getBoundingClientRect(); return [scrollY, box.x, box.y].map(Math.round).join(); };
  const started = performance.now();
  let last = where();
  let since = started;
  while (performance.now() - started < 10_000) {
    await new Promise((done) => setTimeout(done, 50));
    const now = where();
    if (now !== last) [last, since] = [now, performance.now()];
    else if (performance.now() - since > 500) return "at rest";
  }
  return "STILL MOVING after 10 s";
});

// Every stop of the keyboard, each read at rest. Pictured: the ones an earlier drive read while the page was gliding, and any that is out of view or covered.
async function walk(page, size) {
  const asked = /^(Replay 1 |How safety works|Check in$)/;
  const tell = (at) => `"${at.name.slice(0, 45)}" [${at.where}] at ${Math.round(at.box.x)},${Math.round(at.box.y)}, ${Math.round(at.box.width)}x${Math.round(at.box.height)}: ${at.inView ? "in view" : "OUT OF VIEW"}, ${at.seen ? "nothing over it" : "COVERED"}, ring ${at.ring || "NONE"}`;
  const said = [];
  let lost = 0; // past the last stop the browser itself has the focus once; twice running is the end
  let i = 1;
  for (; i <= 120 && lost < 2; i++) {
    await page.keyboard.press("Tab");
    const state = await rest(page);
    const at = await page.evaluate(focused);
    lost = at ? 0 : lost + 1;
    if (!at) continue;
    if (at.again || asked.test(at.name) || !at.inView || !at.seen || state !== "at rest") {
      await shot(page, `walk-${size}-${String(i).padStart(2, "0")}`);
      said.push(`stop ${i}${at.again ? " (the first one again)" : ""}, ${state}: ${tell(at)}`);
      if (at.name === "Check in") {
        await page.waitForTimeout(PLAY_MS);
        await shot(page, `walk-${size}-${String(i).padStart(2, "0")}-played`);
        said.push(`stop ${i}, once the step has played: ${tell(await page.evaluate(focused))}`);
      }
    }
    if (at.again) break;
  }
  return [`${i} presses of Tab; every stop not named here was in view with nothing over it`, ...said];
}

// The drawn phone's button: a press as a screen reader sends it, a plain click of the mouse, then the Enter key. It is a drawing: nothing is checked in anywhere.
async function holdButton(page, size) {
  await place(page, "#how-it-works", 0.5);
  const button = page.locator("#how-it-works button.lp-hold").first();
  await button.waitFor({ state: "attached" });
  // The scroll plays this step: at 0.4 of it the button is on the screen and the phone is not yet in.
  await page.evaluate(() => {
    const box = document.querySelector("#how-it-works li[data-step='1']").getBoundingClientRect();
    scrollTo({ top: scrollY + box.top - (0.85 * innerHeight - 0.4 * (box.height + 0.35 * innerHeight)), behavior: "instant" });
  });
  await page.waitForTimeout(2000);
  const said = [];
  const read = async (n, what) => {
    await shot(page, `button-${size}-${n}`);
    said.push(`${what}: pressed ${await button.getAttribute("aria-pressed")}, it reads "${(await button.innerText()).split("\n")[0].trim()}", its name is "${await button.getAttribute("aria-label")}"`);
  };
  await read(1, "before");
  await button.evaluate((el) => el.click());
  await page.waitForTimeout(1500);
  await read(2, "after a press as a screen reader sends it");
  const box = await button.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(1500);
  await read(3, "after a plain click of the mouse");
  await button.evaluate((el) => el.focus({ preventScroll: true }));
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1500);
  await read(4, "after the Enter key");
  return said;
}

const started = Date.now();
console.log(`${SITE}, version.txt ${await version()}, ${new Date().toISOString()}\n`);
try {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ channel: "chromium", args: ["--font-render-hinting=none"] }); // or Linux snaps letters to whole pixels
  console.log(`browser: ${await browser.newPage().then(async (page) => { const agent = await page.evaluate(() => navigator.userAgent); await page.close(); return agent; })}\n`);
  const sizes = Object.keys(SIZES);
  const all = [
    ["the keyboard at rest", "390", walk],
    ["the keyboard at rest", "1440", walk],
    ...sizes.map((size) => ["the hero's photograph", size, hero]),
    ["the hero's photograph, motion turned off", "390", (page, size) => hero(page, size, "-reduced"), "reduce"],
    ...NARROW.map((size) => ["which step is lit", size, steps]),
    ...sizes.map((size) => ["the cards of What is Blend'n?", size, cards]),
    ...sizes.map((size) => ["the heading of In short", size, heading]),
    ["the drawn phone's button", "1440", holdButton],
    ...["390", "1440"].map((size) => ["the support link in Safety", size, supportLink]),
  ];
  const asked = process.argv.slice(2);
  const jobs = all.filter(([what, size]) => !asked.length || asked.includes(`${what}, ${size}`));
  for (const name of asked) if (!all.some(([what, size]) => name === `${what}, ${size}`)) failed.push(`${name}: NOT MEASURED (no such reading)`);
  const told = new Map(jobs.map(([what, size]) => [`${what}, ${size}`, "NOT MEASURED"]));
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [what, size, read, motion] = job;
      let why;
      for (let i = 0; i < 2; i++) {
        let page;
        try {
          page = await open(browser, size, motion);
          told.set(`${what}, ${size}`, (await read(page, size)).join("\n    "));
          why = null;
          break;
        } catch (e) {
          why = short(e);
        } finally {
          await page?.context().close();
        }
      }
      if (why) failed.push(`${what}, ${size}: NOT MEASURED (${why})`);
    }
  }));
  await browser.close();
  console.log([...told].map(([what, lines]) => `${what}\n    ${lines}`).join("\n\n"));
  console.log(`\n${told.size} readings, ${Math.round((Date.now() - started) / 1000)} s`);
} catch (e) {
  failed.push(`everything: NOT MEASURED (${short(e)})`);
}
console.log(`SENDING REQUESTS THAT LEFT: ${left.size}${[...left].map((l) => ` ${l}`).join("")}. Refused on the way: ${[...refused].join(", ") || "nothing"}`);
console.log(`READINGS THAT FAILED: ${failed.length}${failed.map((f) => `\n  ${f}`).join("")}`);
console.log(`\nversion.txt after: ${await version()}`);
