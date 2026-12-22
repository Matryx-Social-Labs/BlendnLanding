// node variant.mjs <checkout> <name>: a copy of the branch with one way of keeping a long city, and fonts of its own for each card.
import { readFile, rm, writeFile } from "node:fs/promises";
const [checkout, name] = process.argv.slice(2);
const file = `${checkout}/src/lib/shareCard.ts`;
let text = await readFile(file, "utf8");
const swap = (from, to) => {
  if (text.split(from).length !== 2) throw new Error(`not there once: ${from}`);
  text = text.replace(from, () => to);
};
swap("export function cardFonts(): Promise<Font[]> {", "export async function cardFonts(): Promise<Font[]> {");
swap("  return fonts;\n}", "  return (await fonts).map((font) => ({ ...font, data: font.data.slice(0) }));\n}");
swap("lineClamp: 1, fontWeight: 500", 'whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontWeight: 500');
const place = { "as-is": "", "break-word": ' wordBreak: "break-word",', anywhere: ' overflowWrap: "anywhere",' }[name];
swap("lineClamp: 2, fontWeight: 500,", `lineClamp: 2,${place} fontWeight: 500,`);
await rm(file); // the copy is made of hard links
await writeFile(file, text);
