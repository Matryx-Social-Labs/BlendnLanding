// node --test src/lib/livePhone.test.ts
// SCRUM-1793: the crew page had the app's new faces while the phone on the home page still drew the old ones. Both are
// copied from the app, each by its own script, so neither may be brought up to date without the other.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const COVER_LIMIT = 60 * 1024;

type Faces = { CREATURE_SPECIES: string[]; CREATURE_MOODS: string[]; CREATURE_HUES: { name: string }[]; faceMarkup: (species: string, mood: string, hue: number) => string };
type Phone = Faces & {
  creatureFor: (pseudonym: string) => { species: string; mood: string; hue: number };
  Creature: ComponentType<{ pseudonym: string }>;
  plate: (kind: string, cover?: string) => string;
  JAZZ_COVER: string;
  ROOM: { cover: string };
};

let out = "";
let phone: Phone;
let crew: Faces;
const load = async (name: string, contents: string) => {
  const outfile = join(out, `${name}.mjs`);
  await build({ stdin: { contents, resolveDir: join(ROOT, "src/components/live-phone"), loader: "ts" }, outfile, bundle: true, format: "esm", platform: "node", jsx: "automatic", packages: "external", logLevel: "error" });
  return import(pathToFileURL(outfile).href);
};
before(async () => {
  out = mkdtempSync(join(ROOT, "node_modules", ".live-phone-test-"));
  phone = await load("phone", 'export * from "./app-source/creatures"; export { Creature, plate } from "./parts"; export { JAZZ_COVER, ROOM } from "./demoData";');
  // crewEmblem.ts exports the emblem alone; its own test holds that to the app's drawing.
  crew = await load("crew", `${readFileSync(join(ROOT, "src/lib/crewEmblem.ts"), "utf8")}\nexport { CREATURE_SPECIES, CREATURE_MOODS, CREATURE_HUES, faceMarkup };`);
});
after(() => out && rmSync(out, { recursive: true, force: true }));

const facesOf = ({ CREATURE_SPECIES, CREATURE_MOODS, CREATURE_HUES, faceMarkup }: Faces) =>
  new Map(CREATURE_SPECIES.flatMap((species) => CREATURE_MOODS.flatMap((mood) => CREATURE_HUES.map((hue, i) => [`${species}, ${mood}, ${JSON.stringify(hue)}`, faceMarkup(species, mood, i)] as const))));

test("the phone draws the same faces as the crew page: every animal, mood and colour", () => {
  const [ours, theirs] = [facesOf(phone), facesOf(crew)];
  assert.ok(theirs.size > 1000, `${theirs.size} faces`);
  assert.deepEqual([...ours.keys()], [...theirs.keys()]);
  assert.deepEqual([...ours.keys()].filter((face) => ours.get(face) !== theirs.get(face)), []);
  const { species, mood, hue } = phone.creatureFor("Golden Lynx");
  assert.ok(renderToStaticMarkup(createElement(phone.Creature, { pseudonym: "Golden Lynx" })).includes(phone.faceMarkup(species, mood, hue)), "and puts them on the screen as they are");
});

test("the live event has its cover, light and with its credit beside it", () => {
  const cover = phone.JAZZ_COVER;
  assert.equal(phone.ROOM.cover, cover);
  assert.ok(phone.plate("liveMusic", cover).startsWith(`url(${cover}) `));
  assert.ok(statSync(join(ROOT, "public", cover)).size <= COVER_LIMIT, `${cover} is over ${COVER_LIMIT / 1024} KB`);
  const credits = readFileSync(join(ROOT, "public/live-phone/CREDITS.md"), "utf8");
  assert.ok(credits.includes(`# ${cover.split("/").pop()}\n`));
  for (const line of [/^- Source: https:\/\/\S/m, /^- Author: \S/m, /^- Licence: \S/m]) assert.match(credits, line);
});
