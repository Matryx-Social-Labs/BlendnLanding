// node words/list.mjs: main against the branch, every file of the two builds, every difference named. Hashes in file names are
// read as one name. The branch types every apostrophe as ’, so each file is also compared with both marks read as one.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const TITLE = "the name in the title and share text, header and footer";
const EXPECTED = {
  "404.html": "the page keeps the site's header and footer, new words, three links",
  "assets/DocPage.js": "the layout of the document pages, a file of its own if the build splits it",
  "assets/FriendInvite.js": "the friend page's words",
  "assets/MarkdownPage.js": "the text of help, safety and guidelines",
  "assets/NotFound.js": "the not-found page",
  "assets/TermsPage.js": "the name of the file it loads",
  "assets/index.css": "rules the changed markup gained or no longer needs",
  "assets/index.js": "the site's words",
  "community-guidelines.html": "the page's words",
  "delete-account.html": TITLE,
  "help.html": "the page's words",
  "index.html": "the home page's words, title and share text",
  "invite.html": "the page's words",
  "llms.txt": "the whole file is new",
  "privacy.html": TITLE,
  "safety.html": "the page's words",
  "terms.html": TITLE,
  "og/og-default.png": "drawn again: new headline and line",
  "og/og-guidelines.png": "drawn again: new line",
  "og/og-delete-account.png": "drawn again: the apostrophe",
  "og/og-invite.png": "drawn again: the apostrophe",
  "og/og-privacy.png": "drawn again: the apostrophe",
  "og/og-safety.png": "drawn again: the apostrophe",
  "og/og-terms.png": "drawn again: the apostrophe",
};
const HASHED = /^(assets\/.+)-[A-Za-z0-9_-]{8}(\.(?:js|css))$/;
const TEXT = /\.(html|js|css|txt|xml|json|svg)$/;
const say = (line = "") => console.log(line);
let failed = false;
const check = (ok, line) => (say(`${ok ? "ok  " : "FAIL"} ${line}`), ok || (failed = true));

function load(dir) {
  const names = readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => statSync(join(dir, f)).isFile());
  const plain = (f) => f.replace(HASHED, "$1$2");
  const renamed = names.filter((f) => plain(f) !== f).map((f) => [f.slice(7), plain(f).slice(7)]);
  return new Map(names.map((f) => [plain(f), TEXT.test(f) ? renamed.reduce((t, [from, to]) => t.replaceAll(from, to), readFileSync(join(dir, f), "utf8")) : readFileSync(join(dir, f)).toString("base64")]));
}
const oneMark = (text) => text.replace(/(?<=[a-z0-9])(?:'|&#x27;|&#39;)(?=[a-z])/gi, "’");
const differing = (a, b, read = (t) => t) => [...new Set([...a.keys(), ...b.keys()])].filter((f) => !a.has(f) || !b.has(f) || read(a.get(f)) !== read(b.get(f))).sort();
function diff(a, b) {
  writeFileSync("out/a.tmp", a.join("\n") + "\n");
  writeFileSync("out/b.tmp", b.join("\n") + "\n");
  try { execFileSync("diff", ["-U0", "out/a.tmp", "out/b.tmp"]); return []; }
  catch (error) { return String(error.stdout).split("\n").filter((l) => /^[+-](?![+-]{2} )/.test(l)); }
}
const WORDS = /\b(content|alt|aria-label|title|placeholder)="([^"]*)"/g;
/** A line for each run of text and each worded attribute. */
const words = (html) => oneMark(html).replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, (tag) => `\n${[...tag.matchAll(WORDS)].map((m) => `[${m[1]}] ${m[2]}`).join("\n")}\n`).split("\n").map((l) => l.trim()).filter(Boolean);
/** A line for each tag, its words left out. */
const tags = (html) => (html.match(/<[^>]+>/g) ?? []).map((tag) => tag.replace(WORDS, '$1="…"').replace(/ id="radix-[^"]*"| aria-(controls|labelledby)="radix-[^"]*"/g, ""));

const [main, again, branch] = ["main", "main-again", "pr"].map((b) => load(`built/${b}`));
check(differing(main, again).length === 0, `control: main built twice, ${main.size} files, differing: ${differing(main, again).join(", ") || "none"}`);
const files = differing(main, branch);
const more = differing(main, branch, oneMark);
say(`build: ${main.size} files on main, ${branch.size} on the branch, ${files.length} differ`);
for (const f of files) check(EXPECTED[f], `${f}: ${EXPECTED[f] ?? "NOT EXPECTED"}${TEXT.test(f) && !more.includes(f) ? " (only the apostrophe)" : ""}`);

for (const f of files.filter((f) => f.endsWith(".html"))) {
  say(`\n===== ${f}, words (the apostrophe read as one mark)`);
  for (const line of diff(words(main.get(f) ?? ""), words(branch.get(f) ?? ""))) say(`  ${line.slice(0, 1500)}`);
  say(`----- ${f}, tags`);
  for (const line of diff(tags(main.get(f) ?? ""), tags(branch.get(f) ?? ""))) say(`  ${line.slice(0, 400)}`);
}

say("\n===== the policies");
const article = (html) => html.match(/<article[\s\S]*<\/article>/)?.[0] ?? "";
for (const f of ["privacy.html", "terms.html", "delete-account.html"]) check(article(main.get(f)).length > 5000 && article(main.get(f)) === article(branch.get(f)), `${f}: the article is the same, byte for byte (${article(main.get(f)).length} characters)`);

say("\n===== getting the app: today's answer, in the three places the page has it");
const SAYS = "On iPhone, Blend’n is in beta through TestFlight, Apple’s app for testing new apps. Android is coming. Blend’n is not in the App Store or Google Play yet.";
const home = branch.get("index.html");
const part = (id) => home.match(new RegExp(`<section[^>]*id="${id}"[\\s\\S]*?</section>`))?.[0] ?? "";
const schema = part("faq").match(/<script[\s\S]*?<\/script>/)?.[0] ?? "";
for (const [place, html] of [["FAQ 7", part("faq").replace(schema, "")], ["FAQ structured data", schema], ["Get the app", part("download")]])
  check(html.split(SAYS).length === 2 && html.split("Google Play yet.").length === 2, `${place}: once, and "not in … yet" once`);

const rules = (css) => css.replace(/\}/g, "}\n").split("\n").filter(Boolean);
const [was, is] = [rules(main.get("assets/index.css")), rules(branch.get("assets/index.css"))];
say(`\nstylesheet, rules gained: ${is.filter((r) => !was.includes(r)).join(" ") || "none"}`);
say(`stylesheet, rules lost: ${was.filter((r) => !is.includes(r)).join(" ") || "none"}`);
const size = (text) => `${text?.length} characters, ${text && gzipSync(text).length} bytes compressed`;
for (const f of [...branch.keys()].filter((f) => /^(index\.html|help\.html|404\.html|assets\/.*\.(js|css))$/.test(f)).sort()) if (main.get(f) !== branch.get(f)) say(`${f}: ${size(main.get(f))} on main; ${size(branch.get(f))} on the branch`);

const [linkedMain, linked] = [load("built/shared-main"), load("built/shared-pr")];
check(linked.size > 50 && differing(linkedMain, linked, oneMark).length === 0, `pages behind a link (/e, /v, /c, three visitors): ${linked.size} files, ${differing(linkedMain, linked).length} differ, all of them only in the apostrophe: ${differing(linkedMain, linked, oneMark).join(", ") || "yes"}`);
process.exitCode = failed ? 1 : 0;
