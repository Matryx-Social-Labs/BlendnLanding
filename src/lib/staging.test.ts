// node --test src/lib/staging.test.ts
// A staging build (SITE_URL set, seo/13) is never indexed and names only itself; a build that
// claims to be www.blendn.app never reads the staging API. SITE is read when a module loads, so
// each staging case runs in its own process.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PAGES } from "./pageMeta.ts";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const VITE = join(ROOT, "node_modules/vite/bin/vite.js");
const STAGING = "https://blendn-landing-staging.vercel.app";
const STAGING_API = "https://staging-api.blendn.app";
const BANNER = "STAGING BUILD";
const ID = "d6908246-a2cc-496c-a3ed-64bbb4fe7494";

/** `vite build` into `outDir` with `env` on top of a clean environment. */
const viteBuild = (outDir: string, env: Record<string, string>) =>
  spawnSync(process.execPath, [VITE, "build", "--outDir", outDir, "--emptyOutDir", "--logLevel", "error"], {
    cwd: ROOT,
    encoding: "utf8",
    env: { PATH: process.env.PATH, HOME: process.env.HOME, ...env },
  });

const bundle = (dist: string) =>
  readdirSync(join(dist, "assets")).filter((f) => f.endsWith(".js")).map((f) => readFileSync(join(dist, "assets", f), "utf8")).join("\n");

let staging = "";
let production = "";
before(() => {
  staging = mkdtempSync(join(tmpdir(), "blendn-staging-"));
  production = mkdtempSync(join(tmpdir(), "blendn-production-"));
  for (const [dir, env] of [
    // A trailing slash is trimmed, or every URL would carry "//".
    [staging, { SITE_URL: `${STAGING}/`, SHARE_API_ORIGIN: STAGING_API }],
    // What Vercel's production build sees: no SITE_URL, the production API.
    [production, { VERCEL_ENV: "production", SHARE_API_ORIGIN: "https://api.blendn.app" }],
  ] as const) {
    const run = viteBuild(dir, env);
    assert.equal(run.status, 0, run.stderr);
  }
});
after(() => {
  rmSync(staging, { recursive: true, force: true });
  rmSync(production, { recursive: true, force: true });
});

test("a staging build: every page noindex, canonical and og:url on its own origin, nothing on www.blendn.app", () => {
  for (const page of PAGES) {
    const html = readFileSync(join(staging, page.file), "utf8");
    assert.match(html, /<meta name="robots" content="noindex, nofollow"/, page.file);
    assert.doesNotMatch(html, /content="index, follow"/, page.file);
    if (!page.url) continue;
    const own = `${STAGING}${page.path === "/" ? "/" : page.path}`;
    assert.match(html, new RegExp(`<link rel="canonical" href="${own}"`), page.file);
    assert.match(html, new RegExp(`<meta property="og:url" content="${own}"`), page.file);
    assert.doesNotMatch(html, /rel="canonical" href="https:\/\/www\.blendn\.app/, page.file);
  }
});

test("a staging build's robots.txt points at its own sitemap, which lists nothing (its pages are noindex)", () => {
  const robots = readFileSync(join(staging, "robots.txt"), "utf8");
  assert.match(robots, /^User-agent: \*$/m);
  assert.match(robots, /^Allow: \/$/m); // crawlers must fetch a page to read its noindex
  assert.match(robots, new RegExp(`^Sitemap: ${STAGING}/sitemap.xml$`, "m"));
  assert.doesNotMatch(readFileSync(join(staging, "sitemap.xml"), "utf8"), /<url>/);
});

test("the production build is unchanged: indexed, canonical on www.blendn.app, its sitemap and robots", () => {
  const home = readFileSync(join(production, "index.html"), "utf8");
  assert.match(home, /<meta name="robots" content="index, follow"/);
  assert.match(home, /<link rel="canonical" href="https:\/\/www\.blendn\.app\/"/);
  assert.match(readFileSync(join(production, "robots.txt"), "utf8"), /^Sitemap: https:\/\/www\.blendn\.app\/sitemap\.xml$/m);
  assert.match(readFileSync(join(production, "sitemap.xml"), "utf8"), /<loc>https:\/\/www\.blendn\.app\/<\/loc>/);
});

test("the yellow banner is in a staging build's app and absent from production's", () => {
  assert.ok(bundle(staging).includes(BANNER));
  assert.ok(!bundle(production).includes(BANNER));
});

test("a staging build serves the production app links: the same AASA and assetlinks, byte for byte", () => {
  for (const file of [".well-known/apple-app-site-association", ".well-known/assetlinks.json"])
    assert.deepEqual(readFileSync(join(staging, file)), readFileSync(join(ROOT, "public", file)), file);
  const [link] = JSON.parse(readFileSync(join(staging, ".well-known/assetlinks.json"), "utf8"));
  assert.equal(link.target.package_name, "com.matryxsociallabs.blendn");
});

test("CI names the staging host once: the alias and every preview's SITE_URL follow it", () => {
  const ci = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8");
  // One line to change when staging.blendn.app is in: the workflow-level STAGING_HOST.
  assert.deepEqual(ci.match(/^ {2}STAGING_HOST: .+$/gm), ["  STAGING_HOST: staging.blendn.app"]);
  const code = ci.split("\n").filter((line) => !line.trim().startsWith("#")).join("\n");
  assert.equal(code.match(/blendn-landing-staging\.vercel\.app|staging\.blendn\.app/g)?.length, 1);
  const previewDeploys = ci.match(/vercel deploy --archive=tgz --yes[^\n]*/g) ?? [];
  assert.equal(previewDeploys.length, 2); // the PR preview and the staging job
  for (const deploy of previewDeploys)
    assert.match(deploy, /--build-env SITE_URL="https:\/\/\$STAGING_HOST" --env SITE_URL="https:\/\/\$STAGING_HOST"/);
  assert.match(ci, /\{\\"alias\\":\\"\$STAGING_HOST\\"\}/);
  // Production never takes the staging host: its SITE_URL is unset (assertSite fails it otherwise).
  assert.doesNotMatch(ci, /--prod[^\n]*SITE_URL/);
});

test("a build that claims www.blendn.app fails if it would read the staging API", () => {
  const dir = mkdtempSync(join(tmpdir(), "blendn-guard-"));
  try {
    const run = viteBuild(dir, { SHARE_API_ORIGIN: STAGING_API });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /SHARE_API_ORIGIN is the staging API but SITE_URL is www\.blendn\.app/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a production deploy fails if SITE_URL is set to anything but www.blendn.app", () => {
  const dir = mkdtempSync(join(tmpdir(), "blendn-guard-"));
  try {
    const run = viteBuild(dir, { VERCEL_ENV: "production", SITE_URL: STAGING });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /SITE_URL is set on a production deploy/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a staging event page is noindex, canonical on staging, and carries the banner", () => {
  const script = `
    import { handle } from "./api/share.ts";
    const body = { available: true, event: { id: "${ID}", title: "Staging night", description: null, startsAt: "2026-12-05T15:30:00.000Z",
      timezone: "Asia/Kolkata", state: "upcoming", indexable: true, minAge: null, place: { venue: null, area: "Bengaluru" }, coverUrl: null, venueUpcoming: [] } };
    const res = await handle(new Request("${STAGING}/api/share?kind=event&id=${ID}"), process.env, async () => Response.json(body));
    console.log(JSON.stringify({ robots: res.headers.get("x-robots-tag"), html: await res.text() }));`;
  const out = execFileSync(process.execPath, ["--input-type=module", "-e", script], {
    cwd: ROOT,
    encoding: "utf8",
    env: { PATH: process.env.PATH, SITE_URL: STAGING, SHARE_API_ORIGIN: STAGING_API },
  });
  const { robots, html } = JSON.parse(out);
  assert.equal(robots, "noindex");
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(html, new RegExp(`<link rel="canonical" href="${STAGING}/e/${ID}">`));
  assert.ok(html.includes(BANNER));
});

test("a production event page is indexed and has no banner", async () => {
  const { handle } = await import("../../api/share.ts");
  const body = { available: true, event: { id: ID, title: "Night", description: null, startsAt: "2026-12-05T15:30:00.000Z", timezone: "Asia/Kolkata",
    state: "upcoming", indexable: true, minAge: null, place: { venue: null, area: "Bengaluru" }, coverUrl: null, venueUpcoming: [] } };
  const res = await handle(new Request(`https://www.blendn.app/api/share?kind=event&id=${ID}`), { SHARE_API_ORIGIN: "https://api.blendn.app" }, async () => Response.json(body));
  const html = await res.text();
  assert.equal(res.headers.get("x-robots-tag"), null);
  assert.match(html, /<meta name="robots" content="index, follow">/);
  assert.ok(!html.includes(BANNER));
});

test("/api/health names the share API's host, never its path, query or the proxy secret", async () => {
  const { handle: health } = await import("../../api/health.ts");
  const secret = "s".repeat(40);
  const res = health({ SHARE_API_ORIGIN: `${STAGING_API}/x?k=1`, SHARE_PROXY_SECRET: secret, VERCEL_ENV: "preview" });
  assert.equal(res.headers.get("cache-control"), "no-store");
  const text = await res.text();
  assert.ok(!text.includes(secret) && !text.includes("k=1"));
  assert.deepEqual(JSON.parse(text), {
    status: "ok",
    environment: "preview",
    site: "https://www.blendn.app",
    shareApi: { host: "staging-api.blendn.app", reads: "staging", proxySecret: true },
  });
  assert.deepEqual((await health({}).json()).shareApi, { host: null, reads: null, proxySecret: false });
});
