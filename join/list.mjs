// node join/list.mjs: main against the branch, every file of the two builds and of the pages behind a link, every difference
// named. The button's label is new everywhere, so main is read with the new label; after that only these may differ:
const EXPECTED = {
  "assets/MarkdownPage.js": "the help page's text, one answer",
  "assets/index.css": "styles of the new section",
  "assets/index.js": "the site's script",
  "help.html": "one answer",
  "index.html": "hero, FAQ and download section",
  "iphone-qr.svg": "new: the code for a computer",
};
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const HELP = [
  "The iPhone beta is open on TestFlight, Apple’s app for testing new apps. Android is coming. We’re starting in Bengaluru.",
  "Join the iPhone beta on TestFlight, Apple’s app for testing new apps. You’ll get an early build: things will change between updates, and some of it will break. We’re starting in Bengaluru, and Android is coming. Send feedback through TestFlight or to support@blendn.app.",
];
// Any control byte but tab, LF and CR: React 18's server writer can leave zeros where a character does not fit its block.
const strays = (bytes) => bytes.filter((b) => (b < 0x20 && ![0x09, 0x0a, 0x0d].includes(b)) || b === 0x7f).length;
assert.equal(strays(Buffer.from("a\0\t\r\n\x1f\x7f’")), 3);
const HASHED = /^(assets\/.+)-[A-Za-z0-9_-]{8}(\.(?:js|css))$/;
const LABEL = ["Join the iOS beta", "Join the iPhone beta"];
let relabelled = [];

function load(dir, relabel) {
  const names = readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => statSync(join(dir, f)).isFile());
  const plain = (f) => f.replace(HASHED, "$1$2");
  const renamed = names.filter((f) => plain(f) !== f).map((f) => [f.slice(7), plain(f).slice(7)]);
  return new Map(
    names.map((f) => {
      if (!/\.(html|js|css)$/.test(f)) return [plain(f), readFileSync(join(dir, f)).toString("base64")];
      let text = renamed.reduce((t, [from, to]) => t.replaceAll(from, to), readFileSync(join(dir, f), "utf8"));
      if (relabel && text.includes(LABEL[0])) {
        relabelled.push(f);
        text = text.replaceAll(...LABEL);
      }
      return [plain(f), text];
    }),
  );
}
const differing = (a, b) => [...new Set([...a.keys(), ...b.keys()])].filter((f) => a.get(f) !== b.get(f)).sort();
const say = (line = "") => console.log(line);
const diff = (name, a, b) => {
  writeFileSync("out/a.tmp", a.replace(/></g, ">\n<") + "\n");
  writeFileSync("out/b.tmp", b.replace(/></g, ">\n<") + "\n");
  let text = "";
  try { execFileSync("diff", ["-U0", "out/a.tmp", "out/b.tmp"]); } catch (error) { text = String(error.stdout); }
  writeFileSync(`out/${name}.diff`, text);
  return text.split("\n").filter((l) => /^[+-](?![+-])/.test(l));
};

const [main, branch] = [load("built/main", true), load("built/pr")];
let failed = false;
const again = differing(load("built/main"), load("built/main-again"));
say(`control, main built twice: files that differ: ${again.join(", ") || "none"}`);
if (again.length) failed = true;
const files = differing(main, branch);
say(`build: ${main.size} files on main, ${branch.size} on the branch`);
say(`the button's label was read as the new one in: ${relabelled.join(", ")}`);
say("files that still differ:");
for (const f of files) {
  say(`  ${f}: ${EXPECTED[f] ?? "NOT EXPECTED"}`);
  if (!EXPECTED[f]) failed = true;
}
for (const f of files.filter((f) => f.endsWith(".html"))) {
  say(`\n${f}, line by line (a line per tag):`);
  for (const line of diff(f, main.get(f), branch.get(f))) say(`  ${line.length > 700 ? `${line.slice(0, 700)}…` : line}`);
}

const texts = "assets/MarkdownPage.js";
const oneAnswer = main.get(texts).includes(HELP[0]) && main.get(texts).replace(...HELP) === branch.get(texts);
say(`\n${texts}: with the help page's new answer put into main's file, ${oneAnswer ? "the same as the branch's" : "NOT the same as the branch's"}`);
if (!oneAnswer) failed = true;

const rules = (css) => css.replace(/\}/g, "}\n").split("\n").filter(Boolean);
const [was, is] = [rules(main.get("assets/index.css")), rules(branch.get("assets/index.css"))];
say(`\nstylesheet, rules gained: ${is.filter((r) => !was.includes(r)).join(" ") || "none"}`);
say(`stylesheet, rules lost: ${was.filter((r) => !is.includes(r)).join(" ") || "none"}`);

const size = (text) => `${text.length} characters, ${gzipSync(text).length} bytes compressed`;
for (const f of ["index.html", "assets/index.js", "assets/index.css"]) say(`${f}: ${size(main.get(f))} on main; ${size(branch.get(f))} on the branch`);

const scripts = (html) => [...html.matchAll(/<(?:script|link)\b[^>]*>/g)].map(([tag]) => tag);
const same = JSON.stringify(scripts(main.get("index.html"))) === JSON.stringify(scripts(branch.get("index.html")));
say(`\nscript and link tags on the home page: ${scripts(branch.get("index.html")).length}, ${same ? "the same as main" : "NOT the same as main"}`);
if (!same) failed = true;

relabelled = [];
const linked = differing(load("built/shared-main", true), load("built/shared-pr"));
say(`pages behind a link (/e, /v, /c, three visitors): ${relabelled.length} carry the button; but for its label, different: ${linked.join(", ") || "none"}`);
if (linked.length) failed = true;
say();
for (const dir of ["main", "pr", "shared-main", "shared-pr"]) {
  const pages = readdirSync(`built/${dir}`, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".html")).sort();
  const counts = pages.map((f) => strays(readFileSync(join("built", dir, f))));
  say(`control bytes in each of the ${pages.length} HTML files of ${dir}: ${pages.map((f, i) => `${f} ${counts[i]}`).join(", ")}`);
  if (!pages.length || counts.some(Boolean)) failed = true;
}
process.exitCode = failed ? 1 : 0;
