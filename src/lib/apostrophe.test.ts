// node --test src/lib/apostrophe.test.ts
// The name is Blend’n with U+2019, as in the app, and so is every other apostrophe a reader or a crawler sees.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const STRAIGHT = /[a-z0-9](?:'|&#39;|&#x27;|&apos;)[a-z]|[a-z]s(?:'|&#39;|&#x27;|&apos;)\s|^(?:'|&#39;|&#x27;|&apos;)(?:s|t|re|ll|ve|d|m)\b/i;
/** Not here: privacy.md, terms.html and delete-account.md, whose text is not edited with the site's. */
const DOCUMENTS = ["src/content/help.md", "src/content/safety.md", "src/content/child-safety.md", "src/content/community-guidelines.md", "public/llms.txt", "index.html", "design/og/cards.html"];

/** The text a module holds: its strings, templates and JSX, never its comments. */
function words(file: string, source: string): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) found.push(node.text);
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(file, source, ts.ScriptTarget.Latest));
  return found;
}
const straight = (texts: string[]) => texts.filter((text) => STRAIGHT.test(text));

test("a straight mark is seen in a string, a template, JSX and an entity, and not in a comment or a quoted value", () => {
  const seen = ["const a = \"Blend'n\";", "const a = `${b} · Blend'n`;", "const a = <p>You're in</p>;", "const a = <p>You&apos;re in</p>;", "const a = '<p>who&#39;s in</p>';", "const a = \"the hosts' yes\";", "const a = `${b}'s crew`;"];
  for (const source of seen) assert.equal(straight(words("a.tsx", source)).length, 1, source);
  const unseen = ["// Blend'n", "/** It's a note */ const a = 1;", "const a = 'one', b = 'two';", "const a = \"<link onload=\\\"this.media='all'\\\">\";", "const a = \"You’re in\";"];
  for (const source of unseen) assert.deepEqual(straight(words("a.tsx", source)), [], source);
});

test("no straight apostrophe in the site's own words", () => {
  const modules = ["src", "api"].flatMap((dir) =>
    readdirSync(join(ROOT, dir), { recursive: true, encoding: "utf8" }).filter((f) => /(?<!\.test)\.tsx?$/.test(f)).map((f) => join(dir, f)),
  );
  assert.ok(modules.length > 50, `read ${modules.length} modules`);
  for (const file of modules) assert.deepEqual(straight(words(file, readFileSync(join(ROOT, file), "utf8"))), [], file);
  for (const file of DOCUMENTS) assert.deepEqual(straight(readFileSync(join(ROOT, file), "utf8").replace(/<!--[\s\S]*?-->/g, "").split("\n")), [], file);
});
