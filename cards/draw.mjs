// node draw.mjs <og handler> <checkout> <covers> <out>: the share cards, drawn by that handler from invented API answers.
// Only the API, the mark and the covers are answered here; the fonts come from the network, as they do live.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const [module, checkout, covers, out] = process.argv.slice(2);
const { handle } = await import(resolve(module));
const ENV = { SHARE_API_ORIGIN: "https://api.example.com", COVER_HOSTS: "covers.example.com" };
const ID = "3d90533f-24c5-4d98-8a78-b44150a7b7b4";

const event = ({ place, ...more } = {}) => ({
  available: true,
  event: {
    id: ID, title: "An invented evening", description: "Invented for a test.", startsAt: "2027-01-09T13:30:00.000Z", timezone: "Asia/Kolkata", state: "upcoming", indexable: true, minAge: 18,
    place: { venue: { id: "an-invented-hall", name: "An invented hall" }, area: "Bengaluru", ...place }, ...more,
  },
});
const venue = (more) => ({ available: true, venue: { id: ID, name: "An invented hall", typeLabel: "Concert hall", area: "Indiranagar", city: "Bengaluru", indexable: true, upcoming: [], ...more } });
const cover = (file) => ({ coverUrl: `https://covers.example.com/events/${file}` });
const LONG_CITY = "Thiruvananthapuram Metropolitan Region";
const CITY = "Thiruvananthapuram"; // one long word: it cannot wrap inside itself

/** name, kind, the API's answer, its status */
const CARDS = [
  ["event", "event", event()],
  ["event-three-line-title", "event", event({ title: "An invented evening of poetry, percussion and slow food under the old banyan", place: { area: LONG_CITY } })],
  ["event-title-cut-long-place", "event", event({ title: "The longest invented evening of poetry, percussion, slow food and stories under the old banyan tree behind the library, until two", place: { venue: { id: "h", name: "The Invented Cultural Centre and Open Air Theatre" }, area: LONG_CITY } })],
  ["event-kannada", "event", event({ title: "ಕನ್ನಡ ಕವಿತೆಯ ಸಂಜೆ", place: { area: "ಬೆಂಗಳೂರು" } })],
  ["event-hindi", "event", event({ title: "कविता और संगीत की शाम", place: { area: "दिल्ली" } })],
  ["event-mixed-and-emoji", "event", event({ title: "Café Zoë & friends: 夜 🎉" })],
  ["event-cancelled", "event", event({ state: "cancelled" })],
  ["event-long-city", "event", event({ place: { area: CITY } })],
  ["event-three-lines-at-88", "event", event({ title: "Midsummer Marathon Improvisations".slice(0, 32) })],
  ["event-three-lines-at-88-cancelled", "event", event({ title: "Midsummer Marathon Improvisations".slice(0, 32), state: "cancelled", place: { area: LONG_CITY } })],
  ["event-long-title-cancelled", "event", event({ title: "An invented evening of poetry, percussion and slow food under the old banyan", state: "cancelled", place: { area: LONG_CITY } })],
  ["event-one-long-word", "event", event({ title: "Thiruvananthapuramkaaranavar" })],
  ["event-kannada-cut", "event", event({ title: "ಕನ್ನಡ ಕವಿತೆಯ ಸಂಜೆ ಮತ್ತು ಜಾನಪದ ಸಂಗೀತ ಹಾಗೂ ಊಟ ಹಳೆಯ ಆಲದ ಮರದ ಕೆಳಗೆ ರಾತ್ರಿ ಎರಡರವರೆಗೆ", place: { area: "ಬೆಂಗಳೂರು" } })],
  ["event-cover-wide", "event", event(cover("wide.jpg"))],
  ["event-cover-tall", "event", event(cover("tall.jpg"))],
  ["event-cover-png-cancelled", "event", event({ ...cover("square.png"), state: "cancelled" })],
  ["venue", "venue", venue()],
  ["venue-long-name-and-city", "venue", venue({ name: "The Invented Cultural Centre and Open Air Theatre of the Old Town", typeLabel: "Performing arts", area: null, city: LONG_CITY })],
  ["venue-long-city", "venue", venue({ typeLabel: "Performing arts", area: null, city: CITY })],
  ["venue-one-long-word", "venue", venue({ name: "Thiruvananthapuramkaaranavar" })],
  ["venue-kannada-long-city", "venue", venue({ typeLabel: "Performing arts", area: null, city: "ತಿರುವನಂತಪುರಂ ಮಹಾನಗರ ಪ್ರದೇಶ" })],
  ["venue-hindi-long-city", "venue", venue({ typeLabel: "Performing arts", area: null, city: "तिरुवनंतपुरम महानगर क्षेत्र" })],
  ["venue-kannada-tall-letters", "venue", venue({ typeLabel: "Gig", area: null, city: "ಶ್ರೀರಂಗಪಟ್ಟಣ" })],
  ["venue-hindi-tall-letters", "venue", venue({ typeLabel: "Gig", area: null, city: "कैंची द्रुत शृंगेरी" })],
  ["venue-no-type-no-city", "venue", venue({ typeLabel: null, area: null, city: null })],
  ["venue-hindi", "venue", venue({ name: "पुस्तकालय भवन", area: "नई दिल्ली" })],
  ["venue-kannada", "venue", venue({ name: "ಕಲಾ ಮಂದಿರ", area: "ಬೆಂಗಳೂರು" })],
  ["event-not-there", "event", { available: false }, 404],
  ["venue-api-down", "venue", {}, 503],
];

async function draw([name, kind, body, status = 200], to) {
  const asked = new Set();
  const fetcher = async (input) => {
    const url = new URL(input);
    asked.add(url.hostname);
    if (url.hostname === "api.example.com") return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    if (url.pathname === "/brand/blendn-mark.svg") return new Response(await readFile(join(checkout, "public/brand/blendn-mark.svg")), { headers: { "content-type": "image/svg+xml" } });
    if (url.hostname === "covers.example.com") return new Response(await readFile(join(covers, url.pathname.replace("/events/", ""))), { headers: { "content-type": url.pathname.endsWith(".png") ? "image/png" : "image/jpeg" } });
    throw new Error(`not expected: ${url}`);
  };
  const started = performance.now();
  const response = await handle(new Request(`https://www.blendn.app/api/og?kind=${kind}&id=${ID}`), ENV, fetcher);
  const bytes = Buffer.from(await response.arrayBuffer());
  const took = performance.now() - started;
  const wanted = status === 200 ? 200 : 302;
  if (response.status !== wanted) throw new Error(`${name}: ${response.status}, not ${wanted}`);
  if (Boolean(body.event?.coverUrl) !== asked.has("covers.example.com")) throw new Error(`${name}: the cover was not asked for, or one was that should not be`);
  if (!to) return took;
  await mkdir(to, { recursive: true });
  await writeFile(join(to, `${name}.txt`), [response.status, ...[...response.headers].map((h) => h.join(": "))].join("\n") + "\n");
  if (status === 200) await writeFile(join(to, `${name}.png`), bytes);
  console.log(`${name}: ${response.status}, ${bytes.length} bytes, ${Math.round(took)} ms`);
  return took;
}

const { ONLY, REVERSED, TIMES } = process.env;
if (TIMES) {
  // How long a warm function takes for a card: the middle one of so many, after three that are not counted.
  const middle = [];
  for (const wanted of ["event", "venue", "venue-kannada"]) {
    const card = CARDS.find(([name]) => name === wanted);
    const took = [];
    for (let i = -3; i < Number(TIMES); i++) {
      const ms = await draw(card);
      if (i >= 0) took.push(ms);
    }
    middle.push(`${wanted} ${took.sort((a, b) => a - b)[Math.floor(took.length / 2)].toFixed(0)} ms`);
  }
  console.log(middle.join(", "));
} else if (ONLY) {
  await draw(CARDS.find(([name]) => name === ONLY), out);
} else {
  // One after another, as a warm function does, and each card twice in a row.
  for (const card of REVERSED ? CARDS.toReversed() : CARDS) {
    await draw(card, out);
    await draw(card, `${out}-again`);
  }
}
