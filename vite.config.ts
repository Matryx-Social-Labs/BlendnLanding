import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { PAGES, pageHead } from "./src/lib/pageMeta.ts";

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
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    pageHeads(),
    mode === 'development' &&
    componentTagger(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
