// node --test src/lib/copy.test.ts
// Gate 11 (seo/02): the site sells nothing 1.0 does not have and never says "match". Reads what a crawler is served:
// each prerendered page's head (vite build) plus its body (the prerender entry), and llms.txt.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "vite";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const PAID = /Blend[’']n\+|Night Pass|matchmaking|Prices didn['’]t load/i;
const MATCH = /\bmatch(es|ed)?\b/i;
const NEVER_SAY = /\bmeet(ing)? strangers\b|\bsafe\b/i; // "Safety" is fine: it names the section, not a promise
// Legal and policy text (legal Epic SCRUM-1122) and the safety page (seo/11) describe the app in their own words;
// "match" there is theirs to change. Every page is still held to PAID.
const MATCH_HANDED_OFF = ["/privacy", "/terms", "/delete-account", "/community-guidelines", "/safety"];

let dist = "";
let ssr = "";
const served = new Map<string, string>();
before(async () => {
  dist = mkdtempSync(join(tmpdir(), "blendn-copy-"));
  // Inside node_modules: the server bundle imports react and friends, which resolve from there.
  ssr = mkdtempSync(join(ROOT, "node_modules", ".copy-test-ssr-"));
  await build({ root: ROOT, logLevel: "error", build: { outDir: dist, emptyOutDir: true } });
  await build({ root: ROOT, logLevel: "error", build: { ssr: "src/prerender.tsx", outDir: ssr, emptyOutDir: true } });
  const { PRERENDERED, render } = await import(pathToFileURL(join(ssr, "prerender.js")).href);
  for (const page of PRERENDERED) served.set(page.path, readFileSync(join(dist, page.file), "utf8") + (await render(page.path)));
});
after(() => {
  rmSync(dist, { recursive: true, force: true });
  rmSync(ssr, { recursive: true, force: true });
});

/** The words a reader sees: tags gone, their content, alt, aria-label, title, placeholder and value kept, entities a crawler would decode. */
const text = (html: string) =>
  [html, ...[...html.matchAll(/\b(?:content|alt|aria-label|title|placeholder|value)="([^"]*)"/g)].map((m) => m[1])]
    .join(" ")
    .replace(/<[^>]+>/g, " ").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

const llms = readFileSync(join(ROOT, "public/llms.txt"), "utf8");

test("the words a reader sees include the head's and each tag's text: meta content, alt, aria-label, title", () => {
  const head = '<meta name="description" content="Find a match"><img alt="A safe night"><a aria-label="Night Pass" title="matchmaking"></a>';
  assert.match(text(head), MATCH);
  assert.match(text(head), NEVER_SAY);
  assert.match(text(head), PAID);
});

test("no page and no llms.txt sells Blend'n+ or a Night Pass, or says matchmaking", () => {
  assert.ok(served.size >= 7, `prerendered ${[...served.keys()]}`);
  for (const [path, html] of served) assert.doesNotMatch(text(html), PAID, path);
  assert.doesNotMatch(llms, PAID, "llms.txt");
});

test("the home page, /help and llms.txt say wave, never match, and promise no safety or strangers", () => {
  for (const [path, html] of served) {
    if (MATCH_HANDED_OFF.includes(path)) continue;
    assert.doesNotMatch(text(html), MATCH, path);
    assert.doesNotMatch(text(html), NEVER_SAY, path);
  }
  assert.doesNotMatch(llms, MATCH, "llms.txt");
  assert.doesNotMatch(llms, NEVER_SAY, "llms.txt");
  assert.match(text(served.get("/")!), /\bwave/i);
});

// D-002: dating is not a reason to be there at 1.0 (the app dropped it in client #637). The question people ask stays,
// answered "No.". /privacy keeps its dating rows: beta builds still collect them and the server still stores them
// (SCRUM-1470), and a policy must not under-describe that; seo/12a removes them once a build without them is out.
const DATING = /\bdating\b|\b(?:a|first) date\b|\bdate night\b/i;
const DATING_QUESTION = /Is Blend[’']n a dating app\?/g;

test("no page but /privacy and no llms.txt offers dating, apart from asking if Blend'n is a dating app", () => {
  assert.match(text("<h3>Is Blend’n a dating app?</h3>").replace(DATING_QUESTION, ""), /^\s*$/);
  for (const offer of ["open to dating", "some for a date", "a first date", "date night"]) assert.match(offer, DATING);
  assert.doesNotMatch("We ask for your date of birth", DATING);
  for (const [path, html] of served) {
    if (path === "/privacy") continue;
    assert.doesNotMatch(text(html).replace(DATING_QUESTION, ""), DATING, path);
  }
  assert.doesNotMatch(llms, DATING, "llms.txt");
});

// D-031: the narrow promise, in the privacy policy only; the store listing waits for the lawyer (SCRUM-1157). Never
// "we never read your battery": the crash reporter (Sentry) includes battery level in its reports.
const NO_APPS_NO_BATTERY =
  "We don't look at the other apps on your phone, and we don't use your battery level or device details to set prices or rank you.";

test("/privacy, and no other page or llms.txt, says once that we don't look at your apps or price by battery", () => {
  for (const [path, html] of served) {
    assert.equal(text(html).split(NO_APPS_NO_BATTERY).length - 1, path === "/privacy" ? 1 : 0, path);
    assert.doesNotMatch(text(html), /never read your battery/i, path);
  }
  assert.ok(!llms.includes(NO_APPS_NO_BATTERY), "llms.txt");
  assert.doesNotMatch(llms, /never read your battery/i, "llms.txt");
  assert.match(text(served.get("/privacy")!), /Last updated:\s+27 November 2026/);
});

test("the home page leads with the headline and carries the support address", () => {
  const home = served.get("/")!;
  const h1 = home.match(/<h1[\s>][\s\S]*?<\/h1>/)?.[0] ?? "";
  assert.equal(text(h1.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim(), "Meet the people at the event you’re already at.");
  const footer = home.match(/<footer[\s>][\s\S]*?<\/footer>/)?.[0] ?? "";
  assert.match(footer, /href="mailto:support@blendn\.app"/);
});

test("the home page's section chips count up from 01 with no gap", () => {
  const chips = [...served.get("/")!.matchAll(/mr-2">(\d\d)<\/span>/g)].map((m) => Number(m[1]));
  assert.ok(chips.length >= 6, `chips ${chips}`);
  assert.deepEqual(chips, chips.map((_, i) => i + 1));
});

test("the live preview draws the app's wave, never a match, a like, a price or Blend'n+", () => {
  const dir = join(ROOT, "src/components/live-phone");
  const files = readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => /\.(tsx?|css)$/.test(f));
  const read = (fs: string[]) => fs.map((f) => readFileSync(join(dir, f), "utf8")).join("\n");
  const source = read(files);
  assert.doesNotMatch(source, /liked each other|said yes|say yes|It[’']s mutual|Never for sale|Blend[’']n\+|PlusScreen|lp-plus|'plus'|PLUS_/);
  // The step is still called "match" in code, so only what it draws is read: copy.ts's strings and every screen's JSX text.
  const copy = readFileSync(join(dir, "app-source/copy.ts"), "utf8");
  const jsx = read(files.filter((f) => f.endsWith(".tsx")));
  const drawn = [...copy.matchAll(/[:=] "([^"]*)"|`([^`]*)`/g), ...jsx.matchAll(/>([^<>{}=;()]+)</g)].map((m) => m[1] ?? m[2]).join("\n");
  assert.match(drawn, /You both waved/);
  for (const banned of [MATCH, PAID, /\bmutual\b|\blike[sd]? (you|each other)\b|\bupgrade\b|\bPlus\b/i]) assert.doesNotMatch(drawn, banned);
});

test("the head has no keywords, language or revisit-after meta", () => {
  for (const [path, html] of served) assert.doesNotMatch(html, /name="(keywords|language|revisit-after)"/, path);
});

test("unknown paths get the not-found page prerendered: one <h1>, readable without script", () => {
  const html = served.get("*");
  assert.ok(html, "the 404 page is prerendered");
  const body = html.slice(html.indexOf('<div id="root"'));
  assert.equal(body.match(/<h1[\s>]/g)?.length, 1);
  assert.match(text(body), /Page not found/);
});

// The words of the two policies change only when the policy itself does, never with the site around them.
// A policy's text is everything inside its rendered page's one <article> (title, date and body) with each tag and comment
// taken out, and nothing else: no entity decoded, no space trimmed or joined. The checksum is of those bytes, in UTF-8.
// It holds the words, not the markup: a list turned from dots to numbers, or a hidden paragraph, is for a review to see.
const policyText = (page: string) => {
  const articles = [...page.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/g)];
  assert.equal(articles.length, 1, "a policy page has one <article>");
  return articles[0][1].replace(/<[^>]*>/g, "");
};
// Taken from www.blendn.app on 24 December 2026, when it served main at f789624541a9f28d3fa981d8331000ac5784e60f.
// When a policy's own words change, its new checksum goes here in the same commit.
const POLICY_SHA256 = {
  "/privacy": "b9435c3e76280779de3b0519d8dd9b5764ea614ed693fdaff751d7d07f80282a",
  "/terms": "ea7706abc46625b0cae23c2a0a885f9165adf514360d6fd131bb9944324b81be",
};

for (const [path, sum] of Object.entries(POLICY_SHA256))
  test(`${path}: not one character of the policy differs from the text on record`, () => {
    assert.equal(createHash("sha256").update(policyText(served.get(path)!), "utf8").digest("hex"), sum, `the words of ${path} changed`);
  });

test("where a link starts in a policy is not its text; a word, a space or an entity is", () => {
  const page = (body: string) => policyText(`<main><article><p>${body}</p></article></main>`);
  const text = page('Read the <a href="/t">terms &amp; more</a>.');
  assert.equal(text, "Read the terms &amp; more.");
  assert.equal(page('<!-- --><a href="/t">Read the terms &amp; more</a>.'), text);
  for (const other of ["Read the term &amp; more.", "Read the  terms &amp; more.", "Read the terms & more.", "Read the terms &amp; more", " Read the terms &amp; more."]) assert.notEqual(page(other), text);
  assert.throws(() => policyText("<main></main>"));
  assert.throws(() => policyText("<article>a</article><article>b</article>"));
});

// The policy pages describe the app in their own words; every other page follows the app: a nickname, Bengaluru first.
const POLICIES = ["/privacy", "/terms", "/delete-account"];
const OLD_NAME = /\bmade-up\b|\banonym|\bpseudonym/i;

test("people go by a nickname: no page but the policies, and no llms.txt, says made-up name, anonymous or pseudonym", () => {
  for (const old of ["under a made-up name", "Anonymous chat", "anonymously", "Respect pseudonyms"]) assert.match(old, OLD_NAME);
  for (const [path, html] of served) if (!POLICIES.includes(path)) assert.doesNotMatch(text(html), OLD_NAME, path);
  assert.doesNotMatch(llms, OLD_NAME, "llms.txt");
});

test("no page's description in a search result or a shared link says it, the policies' included", () => {
  for (const [path, html] of served) for (const [, words] of html.matchAll(/<meta (?:name|property)="(?:og:|twitter:)?description" content="([^"]*)"/g)) assert.doesNotMatch(words, OLD_NAME, path);
});

test("the home page and llms.txt start in Bengaluru, not in India and Canada, and nobody asks about dating", () => {
  for (const [path, words] of [["/", text(served.get("/")!)], ["llms.txt", llms]]) {
    assert.match(words, /Bengaluru first/, path);
    assert.doesNotMatch(words, /India\s+and\s+Canada/, path);
    assert.doesNotMatch(words, DATING, path);
  }
  assert.doesNotMatch(text(served.get("/help")!), DATING, "/help");
});

test("the not-found page keeps the site's header and footer, and offers home, help and the organizers' site", () => {
  const page = served.get("*")!;
  assert.match(page, /<nav [^>]*aria-label="Primary"/);
  assert.match(page, /<footer[\s>]/);
  const main = page.match(/<main[\s>][\s\S]*?<\/main>/)?.[0] ?? "";
  for (const href of ["/", "/help", "https://organizers.blendn.app"]) assert.ok(main.includes(`href="${href}"`), href);
});

test("iPhone and Android, in one wording: the question is the same on / and /help, and no page calls the beta open now", () => {
  for (const path of ["/", "/help"]) assert.match(text(served.get(path)!), /Is Blend[’']n on iPhone and Android\?/, path);
  for (const [path, html] of served) assert.doesNotMatch(html, /beta is open now/, path);
  assert.doesNotMatch(text(served.get("/help")!), /India\s+and\s+Canada/, "/help");
});

test("a message request shows the sender's name and photo: /help says it twice, /safety once, and none says only the name", () => {
  const [help, safety] = ["/help", "/safety"].map((path) => text(served.get(path)!));
  assert.match(help, /A message request also shows them your photo\./);
  assert.match(help, /They can see your name and photo with the request\./);
  assert.match(safety, /they can see your name and photo with it\./);
  for (const [path, html] of served) assert.doesNotMatch(text(html), /can see your name with/, path);
});

test("the third card on the home page has its headline alone, and llms.txt asks for your date of birth", () => {
  const home = text(served.get("/")!);
  assert.match(home, /Find what’s on, show up, and see who else came\./);
  assert.doesNotMatch(home, /scrolling from your couch/);
  assert.match(llms, /Strictly 18\+\. We ask for your date of birth when you join, and refuse anyone younger\./);
});

test("the home page's step 4 names no button the phone beside it lacks", () => {
  const home = text(served.get("/")!);
  assert.match(home, /still under your nicknames\. You decide if and when to show who you are\./);
  assert.doesNotMatch(home, /Swap names/);
});

test("the home page's Safety section tells of the crew's reveal, as /help and /safety do", () => {
  assert.match(text(served.get("/")!), /They see your name if you choose to show it, or your crew reveals itself in a Mix\./);
});

// Google Play's Child Safety Standards (support.google.com/googleplay/android-developer/answer/14747720): a public page that
// loads, names child sexual abuse and exploitation, and names the app or the developer as the store listing does.
const childSafety = () => {
  const html = served.get("/child-safety");
  assert.ok(html, "/child-safety is in the build");
  return html.match(/<main[\s>][\s\S]*?<\/main>/)?.[0] ?? "";
};

test("/child-safety prohibits child sexual abuse and exploitation, and its material, in words, and is for adults", () => {
  const page = text(childSafety());
  assert.match(page, /Child sexual abuse and exploitation \(CSAE\) is prohibited on Blend’n\. So is child sexual abuse material \(CSAM\)\./);
  assert.match(page, /Blend’n is for adults, 18 and over\./);
});

test("/child-safety names the app and the company as the store listing does, and says when it was last updated", () => {
  const page = text(childSafety());
  assert.match(page, /App:\s+Blend’n: Meet People at Events\s/);
  assert.match(page, /Developer:\s+Matryx Social Labs Private Limited\s/);
  assert.match(page, /Last updated:\s+\d{1,2} [A-Z][a-z]+ \d{4}/);
});

test("/child-safety says how to report in the app and by email, at the grievance address and no other", () => {
  const html = childSafety();
  assert.match(text(html), /Press and hold it → +Report/);
  // Seen: the row ends on the button a person taps, and "Report or block" is nowhere in the page's words.
  assert.match(html, />A person<\/td>.*at the top → <strong>Report<\/strong><\/td>/);
  const seen = html.replace(/<[^>]+>/g, " ");
  assert.match(seen, /Open their profile → +••• +at the top → +Report/);
  assert.doesNotMatch(seen, /Report or block/i);
  // Heard: the dots have the name the app gives that button, on this page only.
  const dots = html.match(/<strong([^>]*)>•••<\/strong>/)?.[1] ?? "";
  assert.match(dots, / role="img"/);
  assert.match(dots, / aria-label="Report or block"/);
  for (const [path, other] of served) if (path !== "/child-safety") assert.doesNotMatch(other, /aria-label="Report or block"/, path);
  assert.match(text(html), /By email:\s+write to\s+grievance@blendn\.app/);
  assert.match(html, /href="mailto:grievance@blendn\.app"/);
  assert.deepEqual([...new Set(html.match(/[\w.-]+@[\w-]+\.\w+/g))], ["grievance@blendn.app"]);
});

test("/child-safety says to call 112 in India or the local emergency number, and names no other country's", () => {
  const page = text(childSafety());
  assert.match(page, /If a child is in danger, call\s+112\s+in India, or your local emergency number\.\s+Blend’n can’t send help\./);
  assert.match(childSafety(), /<a href="tel:112"[^>]*><strong>112<\/strong><\/a>/); // a phone calls it; still as bold as its sentence
  assert.doesNotMatch(page, /911|Canada/);
});

test("/child-safety sets no deadline and claims no automatic check", () => {
  const page = text(childSafety());
  assert.doesNotMatch(page, /\b(?:minutes?|hours?|days?|within|immediately)\b/i);
  assert.doesNotMatch(page, /\bscan|\bdetect|\bautomatic|\bAI\b/i);
});

test("the home page's footer and the sitemap lead to /child-safety", () => {
  const footer = served.get("/")!.match(/<footer[\s>][\s\S]*?<\/footer>/)?.[0] ?? "";
  assert.match(footer, /href="\/child-safety"/);
  assert.match(readFileSync(join(dist, "sitemap.xml"), "utf8"), /<loc>https:\/\/www\.blendn\.app\/child-safety<\/loc>/);
});

test("the home page's Safety section gives the support address as a link, as /safety does, in the same sentence", () => {
  const safety = served.get("/")!.match(/<section id="safety"[\s\S]*?<\/section>/)?.[0] ?? "";
  const link = safety.match(/write to <a href="mailto:support@blendn\.app"[^>]*>support@blendn\.app<\/a>\./)?.[0] ?? assert.fail("no link");
  assert.equal(link.replace(/<[^>]+>/g, ""), "write to support@blendn.app.");
});

test("the heading of In short has its full colour wherever it is on the screen: it does not light up by scroll", () => {
  const heading = served.get("/")!.match(/<section[^>]*id="specifications"[\s\S]*?(<h2[\s\S]*?<\/h2>)/)?.[1] ?? "";
  assert.match(text(heading), /Blend’n gets you to hello\./);
  assert.doesNotMatch(heading, /text-reveal/);
});

// Blend'n in one line has one wording, in two lengths. Whatever describes it uses one of them, so no other grows beside them.
// (/privacy says what the app is in its own words, with no "free": policy text, held by its checksum above.)
const LONG_LINE = "Blend’n is a free app for meeting people at events, starting in Bengaluru.";
const SHORT_LINE = "free app for meeting people at events";
const OTHER_LINE = /\bfree app\b(?! for meeting people at events)|\bfor nights out\b|\bthe people at the event you[’']re at\b/i;

const plain = (html: string) => text(html).replace(/\s+/g, " ");
const visible = (html: string) => plain(html.replace(/<script\b[\s\S]*?<\/script>/g, "").replace(/<head>[\s\S]*?<\/head>/, ""));
const data = (html: string, type: string) =>
  [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((d) => d["@type"] === type);

test("Blend'n in one line, the long form: the first answer on the home page and on /help, and the top of llms.txt", () => {
  const home = served.get("/")!;
  const first = data(home, "FAQPage").mainEntity[0];
  assert.equal(first.name, "What is Blend’n?");
  assert.ok(first.acceptedAnswer.text.startsWith(LONG_LINE), "the home page's FAQ data");
  for (const path of ["/", "/help"]) assert.ok(visible(served.get(path)!).includes(`What is Blend’n? ${LONG_LINE}`), path);
  assert.ok(llms.startsWith(`# Blend’n\n\n> ${LONG_LINE} `), "llms.txt");
});

test("Blend'n in one line, the short form: every footer, the home page's descriptions and the app's data", () => {
  for (const [path, html] of served) assert.ok(plain(html.match(/<footer[\s>][\s\S]*?<\/footer>/)?.[0] ?? "").includes(`Blend’n is a ${SHORT_LINE},`), `${path}'s footer`);
  const home = served.get("/")!;
  const descriptions = [...home.matchAll(/<meta (?:name|property)="(?:og:|twitter:)?description" content="([^"]*)"/g)].map((m) => m[1]);
  assert.equal(descriptions.length, 3);
  for (const words of [...descriptions, data(home, "MobileApplication").description]) assert.ok(words.startsWith(`A ${SHORT_LINE},`), words);
});

test("no page and no llms.txt has one of the old lines back, or a free app for anything but meeting people at events", () => {
  for (const other of ["a free app for nights out", "a free app for parties", "the people at the event you’re at"]) assert.match(other, OTHER_LINE);
  for (const [path, html] of served) assert.doesNotMatch(plain(html), OTHER_LINE, path);
  assert.doesNotMatch(llms, OTHER_LINE, "llms.txt");
});

test("an answer read on its own names Blend'n: what people use it for, on the home page and /help, and how to report or block someone", () => {
  for (const path of ["/", "/help"]) assert.ok(visible(served.get(path)!).includes("People use Blend’n to find something to do tonight, and maybe meet someone there."), path);
  assert.ok(visible(served.get("/")!).includes("You can report or block someone on Blend’n from their card in the room, and we never tell people who reported them."));
});

test("llms.txt gives each page a link that opens one, and a line on what it holds", () => {
  const pages = llms.split("\n## Pages\n")[1].trim().split("\n");
  assert.ok(pages.length >= 7, `${pages.length} pages`);
  for (const page of pages) {
    const [, site, path] = page.match(/^- \[[^\]]+\]\(https:\/\/(www|organizers)\.blendn\.app(\/[\w-]*)\): \S.*\.$/) ?? assert.fail(page);
    if (site === "www") assert.ok(served.has(path), path);
  }
});

test("the author tag writes the name as the pages do", () => {
  for (const [path, html] of served) assert.match(html, /<meta name="author" content="Blend’n" \/>/, path);
});
