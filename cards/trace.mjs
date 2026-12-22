// node trace.mjs <checkout> <out>: the og function as a deploy packs it: compiled, with only the files the tracer finds.
import { cp, mkdir, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { nodeFileTrace } from "@vercel/nft";
const [checkout, out] = process.argv.slice(2).map((path) => resolve(path));
await createRequire(join(checkout, "package.json"))("esbuild").build({ entryPoints: [join(checkout, "api/og.ts")], outfile: join(checkout, "og.mjs"), bundle: true, format: "esm", platform: "node", packages: "external" });
const { fileList, warnings } = await nodeFileTrace([join(checkout, "og.mjs")], { base: checkout });
for (const file of fileList) {
  await mkdir(dirname(join(out, file)), { recursive: true });
  await cp(join(checkout, file), join(out, file), { verbatimSymlinks: true });
}
const packed = {};
for (const file of fileList) {
  const name = file.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1] ?? "the function";
  packed[name] = (packed[name] ?? 0) + (await stat(join(checkout, file))).size;
}
console.log([`${checkout}: ${fileList.size} files, ${(Object.values(packed).reduce((a, b) => a + b) / 1e6).toFixed(1)} MB`, ...Object.entries(packed).map(([name, size]) => `  ${name} ${(size / 1e6).toFixed(2)} MB`), ...[...warnings].map((w) => `  warning: ${w.message.split("\n")[0].replaceAll(checkout, "").slice(0, 160)}`)].join("\n"));
