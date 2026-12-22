// Playwright as scripts/render-og.mjs loads it, its Chromium told not to bend letters to the pixel grid, as on a Mac.
const { chromium } = require("playwright");
module.exports = { chromium: { launch: () => chromium.launch({ args: ["--font-render-hinting=none"] }) } };
