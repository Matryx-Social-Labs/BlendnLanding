// ENGINE=chromium|webkit node keys/keys.mjs: the site by keyboard, main and the branch, each built as the live site is.
// Each line is one promise, read on both builds. The job fails if the branch breaks one. Nothing is sent anywhere.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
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
      const y = await page.evaluate(() => scrollY);
      if (width === 1440) await page.screenshot({ path: `out/${ENGINE}-after-page-change-1440-${build}.png` });
      await page.keyboard.press(TAB);
      const next = await page.evaluate(() => !!document.activeElement.closest("main"));
      seen.push({ width, ok: f.tag === "h1" && !f.ring && y === 0 && next, line: `${width}: ${say(f)}, ring ${f.ring}, ${y}px down, next Tab in the content ${next}` });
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
    ["the menu button keeps the browser's ring", ' focus:outline-none rounded-full', " rounded-full"],
    ["the title can take the focus", '<h1 class="section-title text-gray-900">', '<h1 tabindex="-1" class="section-title text-gray-900 outline-none">'],
    ["the menu ends outside the header", "</nav></div></header>", "</nav></div>"],
    ["and starts after it, on the header's own level", '<div class="fixed inset-0 z-[1000]', '</header><div class="fixed inset-0 z-50'],
    ["a table box's ring is drawn inside it", 'overflow-x-auto px-4 sm:mx-0', "overflow-x-auto px-4 outline-offset-[-2px] sm:mx-0"],
    ["footer links under the pointer", "hover:text-pulse-500 transition-colors", "hover:text-pulse-700 transition-colors"],
  ];
  console.log(`\nthe built pages, ${files.length} (${readdirSync("branch/dist").filter((f) => f.endsWith(".html")).length} on the branch)`);
  for (const file of files) {
    let expected = read("main", file);
    const counts = CHANGES.map(([, from, to]) => { const n = expected.split(from).length - 1; expected = expected.replaceAll(from, to); return n; });
    const same = expected === read("branch", file);
    console.log(`  ${file.padEnd(28)}${same ? "the same but for" : "DIFFERS beyond"} ${CHANGES.map(([what], i) => `${what} (${counts[i]})`).join(", ")}`);
    if (!same) broken++;
  }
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
  const shots = ["/privacy", "/terms", "/help", "/safety", "/community-guidelines", "/delete-account", "/nowhere"].flatMap((path) => [390, 1440].map((width) => ({ path, width })));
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
}
console.log(`\n${broken ? `${broken} broken on the branch` : "every promise holds on the branch"}`);
await browser.close();
servers.forEach((s) => s.close());
process.exit(broken ? 1 : 0);
