// node keys/footer.mjs: the footer's two handles on two builds, main/dist and branch/dist, at every width, in Chromium.
// The third column is the branch with its two classes held to widths below 768.
import * as playwright from "playwright";
import { fromHere, serve } from "../join/serve.mjs";

const PORTS = { main: 8621, branch: 8622 };
const servers = await Promise.all(Object.entries(PORTS).map(([name, port]) => serve(`${process.cwd()}/${name}/dist`, port)));
const browser = await playwright.chromium.launch({ channel: "chromium" });
const HELD = "@media (min-width: 768px) { #footer a[title] span { overflow-wrap: normal !important; flex-shrink: 1 !important } }";
const range = (from, to, step) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

async function measure({ build, css = "", widths }) {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, reducedMotion: "reduce", serviceWorkers: "block" });
  await fromHere(context);
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${PORTS[build]}/privacy`, { waitUntil: "load" });
  if (css) await page.addStyleTag({ content: css });
  await page.evaluate(() => document.fonts.ready);
  const seen = {};
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    seen[width] = await page.evaluate(() => {
      const handles = [...document.querySelectorAll("#footer a[title]")].map((a) => {
        const [icon, text] = a.children;
        const range = document.createRange();
        range.selectNodeContents(text);
        const box = icon.getBoundingClientRect();
        return `${range.getClientRects().length} line${range.getClientRects().length > 1 ? "s" : ""}, icon ${Math.round(box.width)}x${Math.round(box.height)}, ends at ${Math.round(range.getBoundingClientRect().right)}`;
      });
      return `${handles.join(" | ")} | page ${document.documentElement.scrollWidth}`;
    });
  }
  await context.close();
  return seen;
}

for (const [title, large, widths] of [["normal text", "", range(320, 1440, 8)], ["200% text", "html { font-size: 200% !important }", range(320, 1440, 16)]]) {
  const [main, branch, held] = await Promise.all([{ build: "main", css: large }, { build: "branch", css: large }, { build: "branch", css: large + HELD }].map((o) => measure({ ...o, widths })));
  const wide = (seen) => widths.filter((w) => Number(seen[w].split("page ")[1]) > w);
  console.log(`\n${title}, ${widths.length} widths from ${widths[0]} to ${widths.at(-1)}`);
  for (const [name, seen] of Object.entries({ main, branch, held })) {
    const other = widths.filter((w) => seen[w] !== main[w]);
    console.log(`  ${name}: other than main at ${other.length} widths (${other.join(" ") || "none"}); page wider than the screen at ${wide(seen).length} (${wide(seen).join(" ") || "none"})`);
  }
  for (const w of widths.filter((w) => [branch, held].some((s) => s[w] !== main[w]) || [390, 768, 824].includes(w))) console.log(`    ${w}\n      main   ${main[w]}\n      branch ${branch[w]}\n      held   ${held[w]}`);
}
await browser.close();
for (const server of servers) server.close();
