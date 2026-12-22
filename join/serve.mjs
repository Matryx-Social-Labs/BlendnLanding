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
if (process.argv[2]) await serve(join(process.cwd(), process.argv[2]), Number(process.argv[3]));
