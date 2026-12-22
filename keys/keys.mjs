// ENGINE=chromium|webkit node keys/keys.mjs: the site by keyboard, main and the branch, each built as the live site is.
// Each line is one promise, read on both builds. It reports what it finds and ends green. Nothing is sent anywhere.
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import * as playwright from "playwright";
import { fromHere, serve } from "../join/serve.mjs";

const ENGINE = process.env.ENGINE ?? "chromium";
// On a Mac, Safari as it comes goes from link to link with Option and Tab; Tab alone stops at form fields.
const TAB = ENGINE === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab";
const BUILDS = { main: 8601, branch: 8602 };
mkdirSync("out", { recursive: true });
const servers = await Promise.all(Object.entries(BUILDS).map(([name, port]) => serve(`${process.cwd()}/${name}/dist`, port)));
const browser = await playwright[ENGINE].launch(ENGINE === "chromium" ? { channel: "chromium" } : {});

async function open(build, path, { width = 390, height = 844, touch = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: width < 600 ? 2 : 1, hasTouch: touch, isMobile: touch, reducedMotion: "reduce", serviceWorkers: "block" });
  await fromHere(context);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.goto(`http://127.0.0.1:${BUILDS[build]}${path}`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700); // hydrated
  return page;
}
// Who has the focus, whether it is behind the open menu, and whether a ring is drawn round it.
const focus = (page) =>
  page.evaluate(() => {
    const e = document.activeElement;
    const s = getComputedStyle(e);
    const clear = /^(transparent|rgba\(.*, 0\))$/.test(s.outlineColor);
    const words = (e.getAttribute("aria-label") ?? e.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 28);
    return { tag: e.tagName.toLowerCase(), id: e.id, words, inMenu: !!e.closest("#mobile-menu"), isBody: e === document.body, isToggle: e.getAttribute("aria-controls") === "mobile-menu", ring: (s.outlineStyle !== "none" && !clear && parseFloat(s.outlineWidth) > 0) || /rgb/.test(s.boxShadow.replace(/rgba\(0, 0, 0, 0\)/g, "")) };
  });
const say = (f) => (f.isBody ? "page" : `${f.tag}${f.id ? `#${f.id}` : ""} "${f.words}"`);
async function tabTo(page, wanted, most = 12) {
  for (let i = 0; i < most; i++) {
    await page.keyboard.press(TAB);
    if (await page.evaluate((s) => document.activeElement.matches(s), wanted)) return true;
  }
  return false;
}
const TOGGLE = "button[aria-controls=mobile-menu]";
const openMenu = async (page) => (await page.locator(TOGGLE).focus(), await page.keyboard.press("Enter"), await page.waitForTimeout(450));
const shut = (page) => page.evaluate(() => document.querySelector("#mobile-menu").getAttribute("aria-hidden") === "true" && !document.querySelector("[inert]") && document.body.style.overflow === "");

const PROMISES = {
  "1 the menu button shows a ring when Tab reaches it": async (build) => {
    const page = await open(build, "/");
    const reached = await tabTo(page, TOGGLE);
    const f = await focus(page);
    await page.screenshot({ path: `out/${ENGINE}-ring-390-${build}.png`, clip: { x: 0, y: 0, width: 390, height: 90 } });
    return [reached && f.ring, `${reached ? "reached" : "not reached"}, ring ${f.ring}`, page];
  },
  "1c at 1440, where there is no menu button, a header link shows its ring": async (build) => {
    const page = await open(build, "/privacy", { width: 1440, height: 900 });
    const reached = await tabTo(page, "header nav a");
    const f = await focus(page);
    await page.screenshot({ path: `out/${ENGINE}-ring-1440-${build}.png`, clip: { x: 0, y: 0, width: 1440, height: 90 } });
    return [reached && f.ring && !(await page.locator(TOGGLE).isVisible()), `${reached ? say(f) : "not reached"}, ring ${f.ring}`, page];
  },
  "1b a finger opening and closing the menu sees no ring": async (build) => {
    const page = await open(build, "/", { touch: true });
    await page.locator(TOGGLE).tap();
    await page.waitForTimeout(450);
    const opened = await focus(page);
    await page.screenshot({ path: `out/${ENGINE}-menu-by-finger-390-${build}.png` });
    await page.locator("#mobile-menu button[aria-label='Close menu']").tap();
    await page.waitForTimeout(450);
    const closed = await focus(page);
    await page.screenshot({ path: `out/${ENGINE}-closed-by-finger-390-${build}.png`, clip: { x: 0, y: 0, width: 390, height: 90 } });
    return [!opened.ring && !closed.ring, `open: ${say(opened)} ring ${opened.ring}; closed: ${say(closed)} ring ${closed.ring}`, page];
  },
  "3 with the menu open, the focus starts in it and Tab never leaves it for the page behind": async (build) => {
    const page = await open(build, "/");
    await openMenu(page);
    const start = await focus(page);
    await page.screenshot({ path: `out/${ENGINE}-menu-by-keyboard-390-${build}.png` });
    const behind = new Set();
    for (const key of [TAB, `Shift+${TAB}`]) for (let i = 0; i < 11; i++) {
      await page.keyboard.press(key);
      const f = await focus(page);
      if (!f.inMenu && !f.isBody) behind.add(say(f));
    }
    return [start.inMenu && behind.size === 0, `starts on ${say(start)}; behind the menu: ${[...behind].join(", ") || "none"}`, page];
  },
  "3b Escape closes the menu, frees the page and gives the button its focus back": async (build) => {
    const page = await open(build, "/");
    await openMenu(page);
    await tabTo(page, "#mobile-menu a", 4);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(450);
    const f = await focus(page);
    return [f.isToggle && (await shut(page)), `focus on ${say(f)}, page free ${await shut(page)}`, page];
  },
  "3e the open menu covers the whole screen, on a policy page and on the home page once scrolled": async (build) => {
    const seen = [];
    let page;
    for (const path of ["/", "/privacy"]) {
      page = await open(build, path);
      await page.evaluate(() => scrollTo({ top: 600, behavior: "instant" }));
      await page.waitForTimeout(300);
      await openMenu(page);
      const r = await page.evaluate(() => { const { top, height } = document.querySelector("#mobile-menu").getBoundingClientRect(); return { top, height, low: !!document.elementFromPoint(195, 780)?.closest("#mobile-menu") }; });
      seen.push({ ok: r.top === 0 && r.height === 844 && r.low, line: `${path}: ${Math.round(r.height)} of 844 high` });
      await page.screenshot({ path: `out/${ENGINE}-menu-scrolled${path.replace("/", "-")}-390-${build}.png` });
      if (path === "/") await page.context().close();
    }
    return [seen.every((s) => s.ok), seen.map((s) => s.line).join("; "), page];
  },
  "3c a section link in the menu closes it, frees the page and goes there, the focus too": async (build) => {
    const page = await open(build, "/");
    await openMenu(page);
    await page.locator("#mobile-menu a", { hasText: "Features" }).focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(900);
    const top = await page.evaluate(() => Math.round(document.getElementById("features").getBoundingClientRect().top));
    const f = await focus(page);
    await page.keyboard.press(TAB);
    const next = await page.evaluate(() => { const at = document.activeElement, s = document.getElementById("features"); return s.contains(at) || !!(s.compareDocumentPosition(at) & Node.DOCUMENT_POSITION_FOLLOWING); });
    return [(await shut(page)) && top >= 0 && top < 200 && f.id === "features" && !f.ring && next, `page free ${await shut(page)}, #features ${top}px from the top, focus on ${say(f)}, ring ${f.ring}, next Tab from there ${next}`, page];
  },
  "3d turning the phone with the menu open leaves a page that works": async (build) => {
    const page = await open(build, "/privacy");
    await openMenu(page);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(450);
    const free = await page.evaluate(() => !document.querySelector("[inert]") && document.body.style.overflow === "");
    return [free, `page free ${free}`, page];
  },
  "2 a footer link to another policy page moves the focus to its content, at the top": async (build) => {
    const seen = [];
    let page;
    for (const width of [390, 1440]) {
      page = await open(build, "/privacy", { width, height: 900 });
      await page.locator("nav[aria-label=Policies] a", { hasText: "Help" }).focus();
      await page.waitForTimeout(1500); // the page glides down to the link; Enter on the way would measure the glide
      await page.keyboard.press("Enter");
      await page.waitForURL("**/help");
      await page.waitForTimeout(1800); // at rest: half a second in, either build can still be a few pixels from the top
      const f = await focus(page);
      const { y, title } = await page.evaluate(() => { const r = document.querySelector('h1').getBoundingClientRect(); return { y: scrollY, title: r.top > 64 && r.bottom < innerHeight }; });
      if (width === 1440) await page.screenshot({ path: `out/${ENGINE}-after-page-change-1440-${build}.png` });
      await page.keyboard.press(TAB);
      const next = await page.evaluate(() => !!document.activeElement.closest("main"));
      seen.push({ width, ok: f.tag === "h1" && !f.ring && title && next, line: `${width}: ${say(f)}, ring ${f.ring}, title in view ${title} (${y}px down), next Tab in the content ${next}` });
      if (width === 390) await page.context().close();
    }
    return [seen.every((s) => s.ok), seen.map((s) => s.line).join("; "), page];
  },
  "2b opening or reloading a page leaves the skip link first": async (build) => {
    const page = await open(build, "/privacy");
    const first = async () => (await page.keyboard.press(TAB), page.evaluate(() => document.activeElement.className));
    const opened = await first();
    await page.locator("nav[aria-label=Policies] a", { hasText: "Help" }).click();
    await page.waitForURL("**/help");
    await page.waitForTimeout(300);
    await page.reload({ waitUntil: "load" });
    await page.waitForTimeout(700);
    const reloaded = await first();
    return [[opened, reloaded].every((c) => c === "skip-to-content"), `opened: ${opened || "nothing"}; reloaded: ${reloaded || "nothing"}`, page];
  },
  "2c on a policy page the skip link takes the next Tab into the content": async (build) => {
    const page = await open(build, "/help");
    const reached = await tabTo(page, ".skip-to-content", 1);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    await page.keyboard.press(TAB);
    const f = await focus(page);
    const inside = await page.evaluate(() => !!document.activeElement.closest("#main"));
    return [reached && inside, `skip link ${reached ? "first" : "not first"}, next Tab on ${say(f)}, in the content ${inside}`, page];
  },
  "2d the home page's skip link moves the focus into the content": async (build) => {
    const page = await open(build, "/");
    const reached = await tabTo(page, ".skip-to-content", 1);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(900);
    const f = await focus(page);
    const y = await page.evaluate(() => scrollY);
    await page.keyboard.press(TAB);
    const next = await focus(page);
    const inside = await page.evaluate(() => !!document.activeElement.closest("#main"));
    return [reached && f.id === "main" && !f.ring && inside, `focus on ${f.isBody ? "page" : `${f.tag}#${f.id}`}, ring ${f.ring}, ${y}px down; next Tab on ${say(next)}, in the content ${inside}`, page];
  },
  "6 at 200% text on a phone no policy page is wider than the screen": async (build) => {
    const seen = [];
    let page;
    for (const path of ["/privacy", "/terms", "/help", "/safety", "/community-guidelines", "/delete-account", "/nowhere"]) {
      await page?.context().close();
      page = await open(build, path);
      await page.addStyleTag({ content: "html { font-size: 200% !important }" });
      await page.waitForTimeout(400);
      const r = await page.evaluate(() => {
        const root = document.documentElement;
        const out = [...document.querySelectorAll("body *")].filter((e) => !e.closest("#mobile-menu, main div:has(> table)") && !e.children.length && e.getBoundingClientRect().right > root.clientWidth + 1);
        return { wide: root.scrollWidth, screen: root.clientWidth, over: root.scrollWidth - root.clientWidth, who: [...new Set(out.map((e) => `${e.tagName.toLowerCase()} "${e.textContent.trim().slice(0, 40)}"`))].slice(0, 4) };
      });
      seen.push({ ok: r.over <= 0, line: `${path} ${r.wide} px on a screen of ${r.screen}${r.over > 0 ? ` (${r.over} too wide: ${r.who.join(", ")})` : ""}` });
      if (path === "/privacy") {
        await page.evaluate(() => { const at = [...document.querySelectorAll("main a[href^='mailto:grievance'], main a[href^='mailto:']")].at(-1); at.scrollIntoView({ behavior: "instant", block: "center" }); });
        await page.waitForTimeout(400);
        await page.screenshot({ path: `out/${ENGINE}-address-200-390-${build}.png` });
        await page.locator("footer a[href*='matrix.social.labs']").evaluate((e) => e.scrollIntoView({ behavior: "instant", block: "center" }));
        await page.waitForTimeout(400);
        await page.screenshot({ path: `out/${ENGINE}-footer-200-390-${build}.png` });
      }
    }
    return [seen.every((s) => s.ok), seen.map((s) => s.line).join("; "), page];
  },
  "8 in high-contrast mode no line stands round the content at rest": async (build) => {
    const seen = [];
    let page;
    for (const [path, what] of [["/", "main"], ["/help", "h1"]]) {
      await page?.context().close();
      page = await open(build, path);
      await page.emulateMedia({ forcedColors: "active" });
      const style = await page.locator(what).first().evaluate((e) => getComputedStyle(e).outlineStyle);
      seen.push({ ok: style === "none", line: `${path} ${what}: ${style}` });
    }
    return [seen.every((s) => s.ok), seen.map((s) => s.line).join("; "), page];
  },
  "7 the open phone menu is a dialog named Menu, and the closed one is not there": async (build) => {
    const page = await open(build, "/privacy");
    const named = () => page.getByRole("dialog", { name: "Menu", exact: true }).count();
    const closed = await named();
    await openMenu(page);
    const opened = await named();
    return [closed === 0 && opened === 1, `closed: ${closed}, open: ${opened}`, page];
  },
  "7b a table that scrolls is named, one that fits is not": async (build) => {
    const seen = [];
    let page;
    for (const [width, large] of [[390, false], [390, true], [1440, false]]) {
      await page?.context().close();
      page = await open(build, "/privacy", { width, height: 900 });
      if (large) await page.addStyleTag({ content: "html { font-size: 200% !important }" });
      await page.waitForTimeout(400);
      const boxes = await page.locator("main div:has(> table)").evaluateAll((list) => list.map((e) => ({ scrolls: e.scrollWidth > e.clientWidth, named: e.getAttribute("aria-label") === "Scrollable table" })));
      const spoken = await page.getByRole("group", { name: "Scrollable table", exact: true }).count();
      const scrolls = boxes.filter((b) => b.scrolls).length;
      seen.push({ ok: spoken === scrolls && boxes.every((b) => b.scrolls === b.named), line: `${width}${large ? " at 200%" : ""}: ${scrolls} of ${boxes.length} scroll, ${spoken} named` });
    }
    return [seen.every((s) => s.ok), seen.map((s) => s.line).join("; "), page];
  },
  "4 at 200% text every table that scrolls sideways can be reached and scrolled by keyboard": async (build) => {
    const page = await open(build, "/privacy");
    await page.addStyleTag({ content: "html { font-size: 200% !important }" });
    await page.waitForTimeout(400);
    const boxes = page.locator("main div:has(> table)");
    const all = await boxes.evaluateAll((list) => list.map((e) => ({ scrolls: e.scrollWidth > e.clientWidth, stop: e.tabIndex === 0 && e.hasAttribute("tabindex") })));
    const at = all.findIndex((b) => b.scrolls);
    if (at < 0) return [false, "no table scrolls: the check proves nothing", page];
    // From the link before the box, by Tab, as a person would come to it.
    await boxes.nth(at).evaluate((e) => { const mark = document.createElement("button"); mark.id = "before"; mark.textContent = "x"; e.before(mark); mark.focus(); });
    await page.keyboard.press(TAB);
    const reached = await boxes.nth(at).evaluate((e) => e === document.activeElement);
    await page.waitForTimeout(900); // the page glides to it
    await page.screenshot({ path: `out/${ENGINE}-table-ring-390-${build}.png` });
    for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight", { delay: 150 }); // held as a finger holds it: Safari scrolls while the key is down
    await page.waitForTimeout(500);
    const moved = await boxes.nth(at).evaluate((e) => Math.round(e.scrollLeft));
    return [reached && moved > 0, `${all.filter((b) => b.scrolls).length} of ${all.length} scroll; reached ${reached}, moved ${moved}px`, page];
  },
  "4b a table that fits adds no stop for Tab": async (build) => {
    const seen = [];
    let page;
    for (const width of [390, 1440]) {
      page = await open(build, "/privacy", { width, height: 900 });
      seen.push(...(await page.locator("main div:has(> table)").evaluateAll((list) => list.map((e) => ({ scrolls: e.scrollWidth > e.clientWidth, stop: e.hasAttribute("tabindex") })))));
      if (width === 390) await page.context().close();
    }
    return [seen.every((b) => b.scrolls || !b.stop), `${seen.length} boxes, ${seen.filter((b) => b.scrolls).length} scroll, ${seen.filter((b) => b.stop).length} stops`, page];
  },
  "5 every footer link under the pointer reads at 4.5 to 1": async (build) => {
    const lowest = [];
    let page;
    for (const width of [390, 1440]) {
      page = await open(build, "/", { width, height: 900 });
      const links = page.locator("footer a:not(:has(img)):not(:has(svg))");
      let worst = { ratio: 99 };
      for (let i = 0; i < (await links.count()); i++) {
        await links.nth(i).hover();
        await page.waitForTimeout(220);
        const read = await links.nth(i).evaluate((e) => {
          const rgb = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
          const light = (c) => rgb(c).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, k) => s + v * [0.2126, 0.7152, 0.0722][k], 0);
          const page = getComputedStyle(document.body).backgroundColor;
          return { words: e.textContent.trim(), colour: getComputedStyle(e).color, ratio: (light(page) + 0.05) / (light(getComputedStyle(e).color) + 0.05) };
        });
        if (read.ratio < worst.ratio) worst = read;
      }
      await links.filter({ hasText: "Community guidelines" }).hover();
      await page.waitForTimeout(300);
      await page.locator("footer").screenshot({ path: `out/${ENGINE}-footer-hover-${width}-${build}.png` });
      lowest.push(`${width}: ${worst.ratio.toFixed(2)} "${worst.words}" ${worst.colour}`);
      if (width === 390) await page.context().close();
    }
    return [lowest.every((l) => Number(l.match(/: ([\d.]+)/)[1]) >= 4.5), `lowest ${lowest.join("; ")}`, page];
  },
};

// The two builds and every promise side by side, four at a time.
const jobs = Object.entries(PROMISES).flatMap(([name, check]) => Object.keys(BUILDS).map((build) => ({ name, check, build })));
const results = {};
await Promise.all([0, 1, 2, 3].map(async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const [ok, line, page] = await job.check(job.build).catch((error) => [false, `ERROR ${error.message.split("\n")[0]}`, null]);
    (results[job.name] ??= {})[job.build] = { ok, line };
    await page?.context().close();
  }
}));
let broken = 0;
console.log(`${ENGINE} ${browser.version()}`);
for (const name of Object.keys(PROMISES)) {
  console.log(`\n${name}`);
  for (const build of Object.keys(BUILDS)) console.log(`  ${build.padEnd(7)}${results[name][build].ok ? "yes" : "NO "} ${results[name][build].line}`);
  if (!results[name].branch.ok) broken++;
}

// Every built page, main and the branch: with only these changes made to main's, the two are the same, byte for byte.
if (ENGINE === "chromium") {
  const read = (build, file) => readFileSync(`${build}/dist/${file}`, "utf8").replace(/(\/assets\/[\w.-]+?)-[\w-]{8}\.(js|css)/g, "$1.$2");
  const files = readdirSync("main/dist").filter((f) => f.endsWith(".html"));
  const CHANGES = [
    ["the menu is a dialog named Menu", ' id="mobile-menu" aria-hidden="true"', ' id="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu" aria-hidden="true"'],
    ["long words wrap", 'class="prose prose-gray max-w-none prose-headings', 'class="prose prose-gray max-w-none break-words prose-headings'],
    ["the home page's content can take the focus", '<main id="main" class="space-y-4 sm:space-y-8">', '<main id="main" tabindex="-1" class="space-y-4 focus:outline-none sm:space-y-8">'],
    ["the title's outline is off only while it has the focus", 'class="section-title text-gray-900 outline-none"', 'class="section-title text-gray-900 focus:outline-none"'],
    ["the footer's handles wrap", 'font-medium text-gray-900">@', 'font-medium text-gray-900 max-md:[overflow-wrap:anywhere]">@'],
    ["and their round icons keep their shape", '<span class="h-12 w-12 md:h-14', '<span class="h-12 w-12 shrink-0 md:h-14'],
  ];
  console.log(`\nthe built pages, ${files.length} (${readdirSync("branch/dist").filter((f) => f.endsWith(".html")).length} on the branch)`);
  for (const file of files) {
    let expected = read("main", file);
    const counts = CHANGES.map(([, from, to]) => { const n = expected.split(from).length - 1; expected = expected.replaceAll(from, to); return n; });
    const same = expected === read("branch", file);
    console.log(`  ${file.padEnd(28)}${same ? "the same but for" : "DIFFERS beyond"} ${CHANGES.map(([what], i) => `${what} (${counts[i]})`).join(", ")}`);
    if (!same) broken++;
  }
}
console.log(`\n${broken ? `${broken} broken on the branch` : "every promise holds on the branch"}`);
await browser.close();
servers.forEach((s) => s.close());
process.exit(0); // it reports; only a job that could not do its work ends red
