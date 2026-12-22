#!/usr/bin/env node
// Writes each indexable page's real HTML into the file Vercel serves for it
// (dist/index.html, dist/privacy.html, …, made by the page-heads plugin in vite.config.ts).
// Runs after `vite build` and `vite build --ssr src/prerender.tsx`. See src/prerender.tsx for why.
//
// Fails the build rather than shipping an empty shell: every page must render real text
// (the noindex 404 page excepted) and exactly one <h1>, and hold no control byte.

import { readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = resolve(ROOT, "dist");
const SSR_DIR = resolve(ROOT, "dist-ssr");
const SSR_ENTRY = join(SSR_DIR, "prerender.js");
const MARKER = '<div id="root"></div>';
const MIN_CHARS = 600;
const isStray = (byte) => (byte < 0x20 && ![0x09, 0x0a, 0x0d].includes(byte)) || byte === 0x7f; // all but tab, LF and CR

if (!existsSync(SSR_ENTRY)) {
  console.error(`✗ prerender: ${SSR_ENTRY} missing; did the --ssr build run?`);
  process.exit(1);
}

const { PRERENDERED, render } = await import(pathToFileURL(SSR_ENTRY).href);

for (const page of PRERENDERED) {
  const file = join(DIST, page.file);
  const template = readFileSync(file, "utf8");
  if (!template.includes(MARKER)) {
    console.error(`✗ prerender: no ${MARKER} in ${page.file}`);
    process.exit(1);
  }

  const body = await render(page.path);
  const text = body.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const h1s = (body.match(/<h1[\s>]/g) || []).length;
  const min = page.noindex ? 1 : MIN_CHARS;
  if (text.length < min || h1s !== 1) {
    console.error(`✗ prerender: ${page.path} rendered ${text.length} chars and ${h1s} <h1> (want ≥ ${min} and 1)`);
    process.exit(1);
  }

  // data-path: main.tsx hydrates only on this path. 404.html is served at every unknown URL
  // ("*" matches none), so it renders afresh there.
  const html = Buffer.from(template.replace(MARKER, `<div id="root" data-path="${page.path}">${body}</div>`));
  const stray = html.findIndex(isStray);
  if (stray !== -1) {
    console.error(`✗ prerender: ${page.file} holds the control byte 0x${html[stray].toString(16).padStart(2, "0")} at byte ${stray}`);
    process.exit(1);
  }
  writeFileSync(file, html);
  console.log(`  ${page.path.padEnd(24)} ${String(text.length).padStart(6)} chars  → ${page.file}`);
}

rmSync(SSR_DIR, { recursive: true, force: true });
console.log(`✓ prerender: ${PRERENDERED.length} pages`);
