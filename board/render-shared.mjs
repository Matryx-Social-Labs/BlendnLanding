// node render-shared.mjs <checkout> <out>: the pages behind a link from the app, made by that checkout's own handlers
// from invented API answers, for three visitors, as production is configured. Status and headers are written too.
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const [checkout, out] = process.argv.slice(2);
const { handle: share } = await import(resolve(checkout, "api/share.ts"));
const { handle: crew } = await import(resolve(checkout, "api/crew.ts"));

const ENV = { SHARE_API_ORIGIN: "https://api.example.com" };
const ID = "3d90533f-24c5-4d98-8a78-b44150a7b7b4";
const TOKEN = "AbCdEfGhIjKlMnOpQrStU_";
const VISITORS = {
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  desktop: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

const event = (more) => ({
  available: true,
  event: { id: ID, title: "An invented evening", description: "Invented for a test.", startsAt: "2027-01-09T13:30:00.000Z", timezone: "Asia/Kolkata", state: "upcoming", indexable: true, minAge: 18, place: { area: "Bengaluru" }, ...more },
});
const venue = { available: true, venue: { id: ID, name: "An invented place", indexable: true, upcoming: [] } };
const invite = { success: true, data: { name: "Nebula", emblemSeed: "915144f67a81cebb", size: 4, invitedBy: { name: "Arjun" } } };
const gone = { success: false, errorCode: "NOT_FOUND", reasonCode: "INVITE_UNAVAILABLE" };

const PAGES = [
  ["e-upcoming", share, `/api/share?kind=event&id=${ID}`, 200, event()],
  ["e-with-a-source", share, `/api/share?kind=event&id=${ID}&s=door`, 200, event()],
  ["e-unlisted", share, `/api/share?kind=event&id=${ID}`, 200, event({ indexable: false })],
  ["e-cancelled", share, `/api/share?kind=event&id=${ID}`, 200, event({ state: "cancelled" })],
  ["e-ended", share, `/api/share?kind=event&id=${ID}`, 200, event({ state: "ended" })],
  ["e-unavailable", share, `/api/share?kind=event&id=${ID}`, 404, { available: false }],
  ["e-failed", share, `/api/share?kind=event&id=${ID}`, 503, {}],
  ["v-found", share, `/api/share?kind=venue&id=${ID}`, 200, venue],
  ["v-unavailable", share, `/api/share?kind=venue&id=${ID}`, 404, { available: false }],
  ["v-failed", share, `/api/share?kind=venue&id=${ID}`, 503, {}],
  ["c-found", crew, `/api/crew?token=${TOKEN}`, 200, invite],
  ["c-dead", crew, `/api/crew?token=${TOKEN}`, 404, gone],
  ["c-failed", crew, `/api/crew?token=${TOKEN}`, 500, {}],
];

await mkdir(out, { recursive: true });
for (const [name, handle, path, status, body] of PAGES)
  for (const [visitor, ua] of Object.entries(VISITORS)) {
    const request = new Request(`https://www.blendn.app${path}`, { headers: { "user-agent": ua } });
    const response = await handle(request, ENV, async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
    await writeFile(join(out, `${name}.${visitor}.html`), await response.text());
    await writeFile(join(out, `${name}.${visitor}.headers.txt`), [response.status, ...[...response.headers].map((h) => h.join(": "))].join("\n") + "\n");
  }
