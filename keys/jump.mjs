// ENGINE=chromium|webkit node keys/jump.mjs: "Features" chosen in the phone menu, five times over on main and on the branch, with
// motion and without, by key and by finger. Where the page comes to rest, and what moved on the way. Prints only; fails nothing.
import * as playwright from "playwright";
import { fromHere, serve } from "../join/serve.mjs";

const ENGINE = process.env.ENGINE ?? "chromium";
const BUILDS = { main: 8611, branch: 8612 };
const servers = await Promise.all(Object.entries(BUILDS).map(([name, port]) => serve(`${process.cwd()}/${name}/dist`, port)));
const browser = await playwright[ENGINE].launch(ENGINE === "chromium" ? { channel: "chromium" } : {});
const jobs = [];
for (let i = 0; i < 5; i++) for (const motion of ["no-preference", "reduce"]) for (const by of ["key", "finger"]) for (const build of Object.keys(BUILDS)) jobs.push({ build, motion, by });
const seen = {};
await Promise.all([0, 1, 2].map(async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { build, motion, by } = job;
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: motion, serviceWorkers: "block" });
    await fromHere(context);
    const page = await context.newPage();
    let line;
    try {
      page.setDefaultTimeout(8000);
      await page.goto(`http://127.0.0.1:${BUILDS[build]}/`, { waitUntil: "load" });
      await page.waitForTimeout(700);
      const link = page.locator("#mobile-menu a", { hasText: "Features" });
      if (by === "key") { await page.locator("button[aria-controls=mobile-menu]").focus(); await page.keyboard.press("Enter"); }
      else await page.locator("button[aria-controls=mobile-menu]").tap();
      await page.waitForTimeout(450);
      await page.evaluate(() => {
        window.trace = [];
        const t0 = performance.now();
        const read = () => {
          const now = { top: Math.round(document.getElementById("features").getBoundingClientRect().top), y: Math.round(scrollY), high: document.documentElement.scrollHeight };
          const last = trace.at(-1);
          if (!last || last.top !== now.top || last.high !== now.high) trace.push({ t: Math.round(performance.now() - t0), ...now });
          requestAnimationFrame(read);
        };
        read();
      });
      if (by === "key") { await link.focus(); await page.keyboard.press("Enter"); } else await link.tap();
      await page.waitForTimeout(3000);
      const trace = await page.evaluate(() => trace);
      const heights = trace.filter((s, i) => i === 0 || s.high !== trace[i - 1].high).map((s) => `${s.t}ms ${s.high}`);
      const end = trace.at(-1);
      line = { top: end.top, note: `rests ${end.top}px from the top after ${end.t}ms; page height ${heights.join(", ")}` };
    } catch (error) { line = { top: null, note: `ERROR ${error.message.split("\n")[0]}` }; }
    (seen[`${motion === "reduce" ? "no motion" : "motion   "} by ${by.padEnd(6)} ${build}`] ??= []).push(line);
    await context.close();
  }
}));
console.log(`${ENGINE} ${browser.version()}`);
for (const [name, lines] of Object.entries(seen).sort()) {
  console.log(`\n${name}: ${lines.map((l) => l.top).join(", ")}`);
  for (const l of lines) if (l.top === null || l.top < 0 || l.top > 200) console.log(`  ${l.note}`);
}
console.log(`\none run in full: ${Object.values(seen)[0][0].note}`);
await browser.close();
servers.forEach((s) => s.close());
