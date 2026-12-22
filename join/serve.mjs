// node join/serve.mjs <folder> <port>: the built site on this machine, compressed as a real host would send it.
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { gzipSync } from "node:zlib";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".txt": "text/plain", ".xml": "application/xml", ".avif": "image/avif", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf" };
const PACKED = /\.(html|js|css|svg|json|txt|xml|ttf|otf)$/;

export function serve(root, port) {
  const cache = new Map();
  const answer = (path) => {
    const wanted = join(root, normalize(path === "/" ? "/index.html" : path));
    const file = [wanted, `${wanted}.html`].find((f) => f.startsWith(root) && existsSync(f) && statSync(f).isFile());
    if (!file) return { status: 404, type: TYPES[".html"], body: gzipSync(readFileSync(join(root, "404.html"))), packed: true };
    const body = readFileSync(file);
    const packed = PACKED.test(file);
    return { status: 200, type: TYPES[extname(file)] ?? "application/octet-stream", body: packed ? gzipSync(body) : body, packed };
  };
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url, "http://localhost");
    if (!cache.has(pathname)) cache.set(pathname, answer(decodeURIComponent(pathname)));
    const { status, type, body, packed } = cache.get(pathname);
    response.writeHead(status, { "content-type": type, "content-length": body.length, ...(packed && { "content-encoding": "gzip" }) }).end(body);
  });
  return new Promise((ready) => server.listen(port, "127.0.0.1", () => ready(server)));
}
/** On a Mac, Safari's engine draws the site's own scroll bar in one picture and not in the next, on main too, and the page moves by it. */
export const NO_BARS = "html { scrollbar-width: none !important; } ::-webkit-scrollbar { display: none !important; }";
const kept = new Map();
async function get(url, agent, tries = 3) {
  try {
    const answer = await fetch(url, { headers: { "user-agent": agent }, signal: AbortSignal.timeout(10_000) });
    const headers = { "content-type": answer.headers.get("content-type") ?? "", "access-control-allow-origin": "*" };
    return { status: answer.status, headers, body: Buffer.from(await answer.arrayBuffer()) };
  } catch (error) {
    if (tries > 1) return get(url, agent, tries - 1);
    throw error;
  }
}
/** Nothing is sent, and a file from another host (the fonts) is asked for once: one of 160 page loads hung for 30 seconds. */
export async function fromHere(context) {
  await context.route("**/*", async (route) => {
    const request = route.request();
    if (request.method() !== "GET") return route.abort();
    const url = request.url();
    if (!url.startsWith("http") || url.startsWith("http://127.0.0.1:")) return route.continue();
    if (!kept.has(url)) kept.set(url, get(url, request.headers()["user-agent"]));
    return route.fulfill(await kept.get(url));
  });
}
if (process.argv[2]) await serve(join(process.cwd(), process.argv[2]), Number(process.argv[3]));
