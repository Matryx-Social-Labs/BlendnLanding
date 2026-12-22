/* eslint-disable react-refresh/only-export-components -- a build-time entry, never hot-reloaded */
// Build-time prerender entry, after the pattern on organizers.blendn.app.
//
// The site is a client-rendered SPA, so a crawler that does not run JavaScript
// (GPTBot, ClaudeBot, PerplexityBot; Bing only sometimes) read an empty
// <div id="root">: no headline, no FAQ, no policies. `vite build --ssr` compiles
// this file and scripts/prerender.mjs writes its output into each page's HTML.
//
// It renders the real App, with a StaticRouter in place of the BrowserRouter, so
// the markup is exactly what the browser would build and main.tsx can hydrate it.
// The stream is read to the end (onAllReady), so the lazy policy pages are in it.

import { Writable } from "node:stream";
import { renderToPipeableStream } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import App from "./App";
import { INDEXED, PAGES } from "./lib/pageMeta";

/** Pages a crawler should read: indexable, and at a fixed path (not /f/:token); and the 404 page. */
export const PRERENDERED = [...INDEXED(), PAGES.find((page) => page.path === "*")!];

/** The page's HTML; "*" (the 404 page) renders at a path no route claims. */
export function render(path: string): Promise<string> {
  const location = path === "*" ? "/404" : path;
  return new Promise((resolve, reject) => {
    let html = "";
    const sink = new Writable({
      write(chunk, _encoding, done) {
        html += chunk.toString();
        done();
      },
    });
    // React 18 writes blocks of 2,048 bytes and leaves zeros at the end of one where a character of several bytes does not fit.
    sink.on("finish", () => resolve(html.replace(/\0/g, "")));
    const stream = renderToPipeableStream(
      <App router={(routes) => <StaticRouter location={location}>{routes}</StaticRouter>} />,
      {
        onAllReady: () => stream.pipe(sink),
        onShellError: reject,
        onError: reject,
      }
    );
  });
}
