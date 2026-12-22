// node covers.mjs <checkout> <out>: three covers, a wide and a tall JPEG and a square PNG, made once from the site's own photo.
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
const [checkout, out] = process.argv.slice(2);
const sharp = createRequire(resolve(checkout, "package.json"))("sharp");
const photo = join(checkout, "public/hero/hero-photo-828.webp");
await mkdir(out, { recursive: true });
await sharp(photo).resize(1600, 900, { fit: "cover" }).jpeg({ quality: 85 }).toFile(join(out, "wide.jpg"));
await sharp(photo).resize(900, 1600, { fit: "cover" }).jpeg({ quality: 85 }).toFile(join(out, "tall.jpg"));
await sharp(photo).resize(900, 900, { fit: "cover" }).png().toFile(join(out, "square.png"));
