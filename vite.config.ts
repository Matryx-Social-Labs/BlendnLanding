import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { renderSVG } from "uqr";
import { INDEXED, PAGES, pageHead } from "./src/lib/pageMeta.ts";
import { assertSite, IS_PRODUCTION_SITE, SITE, STAGING_BANNER } from "./src/lib/share.ts";
import { betaPathFrom, downloadState } from "./src/lib/downloads.ts";

const PLACEHOLDER = "<!--page-head-->";

/**
 * Gives index.html the home page's tags from src/lib/pageMeta.ts, then writes a copy of
 * the built index.html for every other page with that page's tags instead: the same app,
 * but a crawler reading /privacy sees the privacy card. vercel.json maps each path to its file.
 */
function pageHeads(): Plugin {
  const home = PAGES.find((page) => page.file === "index.html")!;
  const others = PAGES.filter((page) => page !== home);
  return {
    name: "page-heads",
    // The prerender's --ssr build has no index.html to write pages from.
    apply: (_, env) => !env.isSsrBuild,
    enforce: "post", // generateBundle has to run after Vite has emitted index.html
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        if (!html.includes(PLACEHOLDER)) throw new Error(`index.html has no ${PLACEHOLDER}`);
        return html.replace(PLACEHOLDER, pageHead(home));
      },
    },
    generateBundle(_, bundle) {
      const index = bundle[home.file];
      const html = index?.type === "asset" ? String(index.source) : "";
      if (!html.includes(pageHead(home))) throw new Error(`the built ${home.file} lost the tags from pageHead()`);
      for (const page of others)
        this.emitFile({ type: "asset", fileName: page.file, source: html.replace(pageHead(home), pageHead(page)) });
      // The sitemap lists exactly the pages that are indexable, from the same table: none on staging.
      const urls = (IS_PRODUCTION_SITE ? INDEXED() : []).map((page) => `  <url><loc>${page.url}</loc></url>\n`).join("");
      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}</urlset>\n`,
      });
      // Allow on staging too: a crawler has to fetch a page to read its noindex.
      this.emitFile({ type: "asset", fileName: "robots.txt", source: `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n` });
      // The code a computer shows beside the iPhone button (src/components/Newsletter.tsx): the same link, from the same place.
      const { url } = downloadState("ios");
      if (url) this.emitFile({ type: "asset", fileName: "iphone-qr.svg", source: renderSVG(url, { ecc: "M", border: 4 }) });
    },
  };
}

assertSite(process.env);

// https://vitejs.dev/config/
export default defineConfig({
  // The yellow bar (src/components/EnvBanner.tsx), baked in at build: empty in production.
  // The static friend invite's beta path (src/pages/FriendInvite.tsx): production one for all, staging its Play link.
  define: {
    __ENV_BANNER__: JSON.stringify(IS_PRODUCTION_SITE ? "" : STAGING_BANNER),
    __BETA_PATH__: JSON.stringify(betaPathFrom(process.env, IS_PRODUCTION_SITE)),
  },
  server: {
    host: "localhost",
    port: 8080,
  },
  plugins: [react(), pageHeads()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
