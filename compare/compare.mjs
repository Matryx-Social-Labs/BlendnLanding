// node compare/compare.mjs: main against the branch, every file of the two builds and of the pages behind a link.
// Two rules, both listed in the output, nothing by hand:
//   1. A script or stylesheet in assets/ is named after a hash of its content (name-XXXXXXXX.js). The names are compared
//      without the hash, wherever they are written, so a changed stylesheet does not make every page look changed.
//   2. The stylesheet may lose rules, never gain, change or move one, and no class of a lost rule may be in use.
// Anything else that differs fails the run.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";

const HASHED = /^(assets\/.+)-[A-Za-z0-9_-]{8}(\.(?:js|css))$/;
const TEXT = /\.(html|js|css)$/;
const SHEET = "assets/index.css";

function load(dir) {
  const names = readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => statSync(join(dir, f)).isFile());
  const plain = new Map(names.map((f) => [f, f.replace(HASHED, "$1$2")]));
  assert.equal(new Set(plain.values()).size, names.length, `${dir}: two files share a name once the hash is gone`);
  const renamed = names.filter((f) => plain.get(f) !== f).map((f) => [f.slice("assets/".length), plain.get(f).slice("assets/".length)]);
  const files = new Map(
    names.map((f) => {
      if (!TEXT.test(f)) return [plain.get(f), readFileSync(join(dir, f)).toString("base64")];
      return [plain.get(f), renamed.reduce((text, [from, to]) => text.replaceAll(from, to), readFileSync(join(dir, f), "utf8"))];
    }),
  );
  return { files, hashed: new Map(renamed.map(([from, to]) => [to, from])) };
}

const differing = (a, b) => [...new Set([...a.keys(), ...b.keys()])].filter((f) => a.get(f) !== b.get(f)).sort();

/** The rules only main has, if the branch's sheet is main's with some taken out; else null. */
function lost(main, branch) {
  const rules = (css) => css.replace(/\}/g, "}\n").split("\n").filter(Boolean);
  const kept = rules(branch);
  let next = 0;
  const gone = rules(main).filter((rule) => (rule === kept[next] ? (next++, false) : true));
  return next === kept.length ? gone : null;
}

const PARTS = /[\s"'`<>=\\]+/;
/** The class names in these rules, and those of them written anywhere in the given pages and scripts. */
function classesIn(rules, texts) {
  const words = new Set(texts.flatMap((text) => text.split(PARTS)));
  const names = new Set(rules.flatMap((rule) => [...rule.split("{")[0].matchAll(/\.((?:\\.|[\w-])+)/g)].map(([, name]) => name.replace(/\\(.)/g, "$1"))));
  return { names, used: [...names].filter((name) => words.has(name) || name.split(PARTS).every((part) => part && words.has(part))) };
}

const main = load("built/dist/main");
const branch = load("built/dist/pr");
const shared = { main: load("built/shared/main"), branch: load("built/shared/pr") };
const texts = [...branch.files, ...shared.branch.files].filter(([f]) => /\.(html|js)$/.test(f)).map(([, text]) => text);
let failed = false;
const say = (line = "") => console.log(line);

const different = differing(main.files, branch.files);
say(`build: ${main.files.size} files on main, ${branch.files.size} on the branch`);
say(`  the same, byte for byte or but for a hashed file name in them: ${main.files.size - different.length}`);
say(`  different: ${different.join(", ") || "none"}`);
if (different.some((f) => f !== SHEET)) failed = true;

const renamed = [...main.hashed].filter(([name, hashed]) => branch.hashed.get(name) !== hashed);
say(`  file names with another hash (rule 1): ${renamed.length} of ${main.hashed.size}`);
for (const [name, hashed] of renamed) say(`    ${hashed} -> ${branch.hashed.get(name) ?? "gone"}`);

if (different.includes(SHEET)) {
  const [a, b] = [main.files.get(SHEET), branch.files.get(SHEET)];
  const gone = lost(a, b);
  say(`\nstylesheet: ${a.length} characters on main, ${b.length} on the branch`);
  if (!gone) {
    say("  it gained, changed or moved a rule: rule 2 does not cover that");
    failed = true;
  } else {
    say(`  rules it lost (rule 2), ${gone.length}, and none gained, changed or moved:`);
    for (const rule of gone) say(`    ${rule}`);
    // Only a plain class rule can be looked up. Part of an @media block, or a rule without a class, needs a person.
    const unclear = gone.filter((rule) => rule.startsWith("@") || !rule.includes("{") || !classesIn([rule], []).names.size);
    if (unclear.length) (failed = true), say(`  not plain class rules, so not covered: ${unclear.join(" ")}`);
    const { names, used } = classesIn(gone, texts);
    say(`  their classes, ${names.size}; written anywhere in the branch's pages or scripts: ${used.join(", ") || "none"}`);
    if (used.length) failed = true;
  }
}

const linked = differing(shared.main.files, shared.branch.files);
say(`\npages behind a link (/e, /v, /c, three visitors): ${shared.main.files.size} files, different: ${linked.join(", ") || "none"}`);
if (linked.length) failed = true;

// The control: one changed word and one changed rule have to show.
const page = branch.files.get("index.html");
const changed = new Map(branch.files).set("index.html", page.replace("<h1", "<h1 data-control"));
assert.notEqual(changed.get("index.html"), page);
assert.ok(differing(branch.files, changed).includes("index.html"));
const sheet = main.files.get(SHEET);
assert.equal(lost(sheet, sheet.replace("opacity:0", "opacity:1")), null);
assert.equal(lost(sheet, `${sheet}.control{color:red}`), null);
assert.deepEqual(classesIn([".cta-primary{color:red}", ".no-such-class{color:red}"], texts).used, ["cta-primary"]);
say("\ncontrol: a changed tag, a changed rule, an added rule and a class in use are each seen");
process.exitCode = failed ? 1 : 0;
