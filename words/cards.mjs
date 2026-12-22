// node words/cards.mjs: the share cards as committed, against the same cards drawn here: how many pixels differ, and by how much.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chromium" });
const page = await browser.newPage();
for (const side of ["main", "pr"])
  for (const name of readdirSync(`committed-${side}`).filter((f) => f.endsWith(".png")).sort()) {
    const pair = [`committed-${side}/${name}`, `${side}/public/og/${name}`].map((f) => readFileSync(f).toString("base64"));
    const seen = await page.evaluate(async (pictures) => {
      const [a, b] = await Promise.all(pictures.map(async (png) => {
        const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
        canvas.drawImage(bitmap, 0, 0);
        return canvas.getImageData(0, 0, bitmap.width, bitmap.height).data;
      }));
      let count = 0, most = 0;
      for (let i = 0; i < a.length; i += 4) {
        const d = Math.max(...[0, 1, 2].map((c) => Math.abs(a[i + c] - b[i + c])));
        if (d) count++;
        most = Math.max(most, d);
      }
      return { count, most };
    }, pair);
    console.log(`${side.padEnd(4)} ${name.padEnd(22)} ${seen.count} pixels differ, at most ${seen.most} of 255`);
  }
await browser.close();
