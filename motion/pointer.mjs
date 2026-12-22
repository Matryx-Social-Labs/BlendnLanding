// xvfb-run node motion/pointer.mjs: the system's pointer over the site in a real window, main and the pointer branch.
// A browser without a window draws no system pointer, so the virtual screen itself is pictured and the mouse is the screen's own.
// It reports what it finds and ends green.
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { fromHere, serve } from "../join/serve.mjs";

const [W, H] = [1440, 900];
const BUILDS = { main: 8711, pointer: 8712 };
mkdirSync("out", { recursive: true });
const servers = await Promise.all(Object.entries(BUILDS).map(([name, port]) => serve(`${process.cwd()}/built/${name}/dist`, port)));
const mouse = (x, y) => execFileSync("xdotool", ["mousemove", String(Math.round(x)), String(Math.round(y))]);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
// The runner's screen has no mouse plugged in, so the browser is told there is one, as Playwright tells it without a window.
const MOUSE = "--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4";
const GRAB = ["-loglevel", "error", "-y", "-f", "x11grab", "-draw_mouse", "1", "-framerate", "30", "-video_size", `${W}x${H}`, "-i", process.env.DISPLAY];
const picture = (file) => execFileSync("ffmpeg", [...GRAB, "-frames:v", "1", "-update", "1", `out/${file}.png`]);

for (const [build, port] of Object.entries(BUILDS)) {
  console.log(`\n${build}`);
  const browser = await chromium.launch({ channel: "chromium", headless: false, args: [MOUSE, "--kiosk", "--window-position=0,0", `--window-size=${W},${H}`] });
  try {
    const context = await browser.newContext({ viewport: null, serviceWorkers: "block" });
    await fromHere(context);
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    await page.bringToFront();
    mouse(W / 2, H / 2);
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "load" });
    await page.waitForTimeout(2500); // hydrated, and the entrances over
    const top = await page.evaluate(() => ({ x: screenX + (outerWidth - innerWidth) / 2, y: screenY + outerHeight - innerHeight, w: innerWidth, h: innerHeight, fine: matchMedia("(pointer: fine) and (hover: hover)").matches }));
    console.log(`  window ${top.w}x${top.h}, starts at ${top.x},${top.y}; a mouse is seen by the page: ${top.fine}`);
    const js = await page.evaluate(() => performance.getEntriesByType("resource").filter((r) => /\.js$/.test(new URL(r.name).pathname)).map((r) => [r.name.split("/").pop(), r.encodedBodySize]));
    console.log(`  scripts loaded on opening: ${js.length}, ${Math.round(js.reduce((n, [, b]) => n + b, 0) / 1024)} KiB packed (${js.map(([n, b]) => `${n.replace(/-[\w-]{8}\.js$/, "")} ${Math.round(b / 1024)}`).join(", ")})`);
    picture(`3-${build}-0-opened-mouse-not-moved`);
    const spot = async (selector) => { const b = await page.locator(selector).first().boundingBox(); return [b.x + Math.min(b.width / 2, 200), b.y + Math.min(b.height / 2, 16)]; };
    const SPOTS = { "1-over-a-link": await spot("header nav a[href*=how-it-works]"), "2-over-text": await spot("#hero p"), "3-over-a-button": await spot("#hero .cta-primary"), "4-over-the-page": [24, top.h - 60] };
    for (const [name, [x, y]] of Object.entries(SPOTS)) {
      mouse(top.x + x - 60, top.y + y + 30); await wait(80);
      mouse(top.x + x, top.y + y); await wait(900);
      picture(`3-${build}-${name}`);
      const r = await page.evaluate(([x, y]) => {
        const e = document.elementFromPoint(x, y);
        const drawn = document.querySelector("svg [id^=filter0_d_91]")?.closest("div");
        const b = drawn?.getBoundingClientRect();
        return { on: `${e.tagName.toLowerCase()} "${e.textContent.trim().slice(0, 30)}"`, cursor: getComputedStyle(e).cursor, drawn: b ? `a drawn arrow at ${Math.round(b.x + b.width / 2)},${Math.round(b.y + b.height / 2)}` : "no drawn arrow" };
      }, [x, y]);
      console.log(`  ${name.slice(2).replaceAll("-", " ").padEnd(14)} at ${Math.round(x)},${Math.round(y)}: ${r.on}; the system's pointer is "${r.cursor}"; ${r.drawn}`);
    }
    // One quick move across the page: how long the drawn arrow takes to arrive.
    mouse(top.x + 200, top.y + 500); await wait(900);
    await page.evaluate(() => {
      window.lag = null; const goal = { x: 0, t: 0 };
      addEventListener("mousemove", (e) => { goal.x = e.clientX; goal.t = performance.now(); });
      const drawn = document.querySelector("svg [id^=filter0_d_91]")?.closest("div");
      const look = () => { if (goal.t && drawn) { const b = drawn.getBoundingClientRect(); if (Math.abs(b.x + b.width / 2 - goal.x) > 4) window.lag = performance.now() - goal.t; } requestAnimationFrame(look); };
      if (drawn) look();
    });
    mouse(top.x + 1100, top.y + 500); await wait(1500);
    const lag = await page.evaluate(() => window.lag);
    console.log(`  after one quick move of 900 px: ${lag === null ? "nothing is drawn, so nothing trails" : `the drawn arrow is still on its way after ${Math.round(lag)} ms`}`);
    // The same walk, filmed.
    const film = spawn("ffmpeg", [...GRAB, "-t", "7", "-c:v", "libx264", "-pix_fmt", "yuv420p", `out/3-${build}.mp4`], { stdio: "inherit" });
    const filmed = new Promise((done) => film.on("exit", done));
    await wait(700);
    let from = [1100, 500];
    for (const to of [...Object.values(SPOTS), [700, 300]]) {
      for (let i = 1; i <= 24; i++) { mouse(top.x + from[0] + ((to[0] - from[0]) * i) / 24, top.y + from[1] + ((to[1] - from[1]) * i) / 24); await wait(12); }
      await wait(600);
      from = to;
    }
    await filmed;
  } catch (error) {
    console.log(`  ERROR ${error.message.split("\n")[0]}`);
  }
  await browser.close();
}
servers.forEach((s) => s.close());
process.exit(0);
