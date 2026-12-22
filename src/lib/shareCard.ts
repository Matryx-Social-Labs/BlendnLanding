// The link-preview cards (Flow 16 · 16.2), 1200x630, as a Satori element tree for @vercel/og.
//
//   E1  an event with a cover: the date stack, the cover contained in the centre 630 square,
//       the mark and the age chip. The title is og:title, never burned into a covered card.
//   E2  an event without one: the date line, the title (3 lines), the place, a ghost mark.
//   V1  a venue: VENUE, the name, type · area.
// Cancelled: E1 lays the white band across and strikes the date (E1c). Everything that must
// survive WhatsApp's square crop sits in the centre 630x630. No counts, nobody's name, no price.
//
// Fonts are fetched at runtime (Satoshi from Fontshare, Geist Mono from Google Fonts) and never
// committed. The mark is the official file, public/brand/blendn-mark.svg, fetched from the site.

import { ageLabel, dateParts, placeLine, type ShareEvent, type ShareVenue } from "./share.ts";

export const OG_W = 1200;
export const OG_H = 630;
const EDGE = 56;
const SQUARE = 630;
const COLUMN_LEFT = (OG_W - SQUARE) / 2;

const INK = "#0D0C0C";
const T2 = "#B3AEAD";
const T3 = "#9A9594";
const ORANGE = "#FF7A1A";
const BRAND = "Satoshi";
const MONO = "Geist Mono";
/** The mark's viewBox, width over height (public/brand/blendn-mark.svg). */
const MARK_ASPECT = 137.43 / 160.08;
/** E2's title: 88 px, or 64 px for a long one (the app's adjustsFontSizeToFit floor, 64/88). */
const LONG_TITLE_CHARS = 32;

type Style = Record<string, string | number>;
export type Node = { type: string; props: { style?: Style; children?: unknown; [k: string]: unknown } };

const h = (type: string, style: Style, children?: unknown, props: Record<string, unknown> = {}): Node => ({
  type,
  props: { style, children, ...props },
});
const div = (style: Style, children?: unknown) => h("div", { display: "flex", ...style }, children);
const svgUri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

export type Assets = {
  /** The official mark, as its SVG text. */
  markSvg: string;
  /** A cover the guard let through, as a data URI. */
  cover?: string | null;
};

function mark(svg: string, height: number, white = false): Node {
  // The DS's white mark is the same path, painted white (BND.mark {fill:'#fff'}).
  const src = svgUri(white ? svg.replace('fill="url(#blendn-mark-g)"', 'fill="#fff"') : svg);
  return h("img", { width: Math.round(height * MARK_ASPECT), height }, undefined, { src, width: Math.round(height * MARK_ASPECT), height });
}

function chip(label: string, height: number, size: number): Node {
  return div(
    { height, padding: `0 ${Math.round(height * 0.45)}px`, borderRadius: height / 2, background: ORANGE, alignItems: "center", justifyContent: "center" },
    h("span", { fontFamily: MONO, fontWeight: 700, fontSize: size, lineHeight: 1, color: INK, letterSpacing: 0.5 }, label),
  );
}

const root = (children: unknown[]) =>
  div({ position: "relative", width: OG_W, height: OG_H, background: INK, overflow: "hidden", color: "#fff", fontFamily: BRAND }, children);

function e1(e: ShareEvent, a: Assets): Node {
  const d = dateParts(e.startsAt, e.timezone).stack;
  const quiet = { fontFamily: MONO, fontWeight: 500, fontSize: 48, lineHeight: "52px", color: T2 };
  const cancelled = e.state === "cancelled";
  const cover = a.cover!;
  return root([
    div({ position: "absolute", left: EDGE, top: EDGE, bottom: EDGE, width: 210, flexDirection: "column", justifyContent: "center", gap: 4 }, [
      h("span", quiet, d.day),
      h(
        "span",
        {
          fontFamily: MONO,
          fontWeight: 700,
          fontSize: 168,
          lineHeight: "160px",
          letterSpacing: -8,
          color: "#fff",
          ...(cancelled ? { textDecoration: "line-through", textDecorationColor: "rgba(255,255,255,0.7)" } : {}),
        },
        d.num,
      ),
      h("span", quiet, d.month),
      h("span", { ...quiet, color: ORANGE, marginTop: 12 }, d.time),
    ]),
    div({ position: "absolute", left: COLUMN_LEFT, top: 0, width: SQUARE, height: SQUARE, overflow: "hidden" }, [
      h("img", { position: "absolute", left: -20, top: -20, width: SQUARE + 40, height: SQUARE + 40, objectFit: "cover", filter: "blur(24px) brightness(0.45)" }, undefined, {
        src: cover,
      }),
      h("img", { position: "absolute", left: 0, top: 0, width: SQUARE, height: SQUARE, objectFit: "contain" }, undefined, { src: cover }),
    ]),
    div({ position: "absolute", right: EDGE, top: EDGE, bottom: EDGE, width: 200, flexDirection: "column", alignItems: "flex-end", justifyContent: "space-between" }, [
      mark(a.markSvg, 120),
      chip(ageLabel(e.minAge), 72, 48),
    ]),
    ...(cancelled
      ? [
          div(
            { position: "absolute", left: 0, right: 0, top: 275, height: 80, background: "#fff", alignItems: "center", justifyContent: "center" },
            h("span", { fontFamily: MONO, fontWeight: 700, fontSize: 48, letterSpacing: 6, color: INK }, "CANCELLED"),
          ),
        ]
      : []),
  ]);
}

function e2(e: ShareEvent, a: Assets): Node {
  const d = dateParts(e.startsAt, e.timezone);
  const long = e.title.length > LONG_TITLE_CHARS;
  const cancelled = e.state === "cancelled";
  const place = placeLine(e);
  return root([
    div({ position: "absolute", right: -180, bottom: -200, width: 720, height: 720, opacity: 0.08, justifyContent: "center" }, mark(a.markSvg, 720, true)),
    div({ position: "absolute", left: COLUMN_LEFT, top: EDGE, bottom: EDGE, width: SQUARE, flexDirection: "column", justifyContent: "center", gap: 24 }, [
      // E2 has no cancelled frame; it borrows E1c's band and struck date, in the column.
      ...(cancelled
        ? [
            div(
              { alignSelf: "flex-start", height: 64, padding: "0 20px", background: "#fff", alignItems: "center" },
              h("span", { fontFamily: MONO, fontWeight: 700, fontSize: 40, letterSpacing: 6, color: INK }, "CANCELLED"),
            ),
          ]
        : []),
      h(
        "span",
        {
          fontFamily: MONO,
          fontWeight: 500,
          fontSize: 48,
          lineHeight: "62px",
          color: cancelled ? T3 : ORANGE,
          ...(cancelled ? { textDecoration: "line-through" } : {}),
        },
        d.line,
      ),
      h(
        "div",
        {
          display: "block",
          lineClamp: 3,
          fontWeight: 700,
          fontSize: long ? 64 : 88,
          lineHeight: long ? "72px" : "92px",
          letterSpacing: -2,
          color: "#fff",
        },
        e.title,
      ),
      ...(place ? [h("div", { display: "block", lineClamp: 2, fontWeight: 500, fontSize: 48, lineHeight: "56px", color: T2 }, place)] : []),
    ]),
    div({ position: "absolute", right: EDGE, top: EDGE, alignItems: "center", gap: 20 }, [chip(ageLabel(e.minAge), 72, 48), mark(a.markSvg, 96)]),
  ]);
}

export function eventCard(e: ShareEvent, a: Assets): Node {
  return a.cover ? e1(e, a) : e2(e, a);
}

export function venueCard(v: ShareVenue, a: Assets): Node {
  const sub = [v.typeLabel, v.area ?? v.city].filter(Boolean).join(" · ");
  return root([
    div({ position: "absolute", left: COLUMN_LEFT, top: EDGE, bottom: EDGE, width: SQUARE, flexDirection: "column", justifyContent: "center", gap: 24 }, [
      h("span", { fontFamily: MONO, fontWeight: 500, fontSize: 48, lineHeight: "62px", letterSpacing: 6, color: ORANGE }, "VENUE"),
      h("div", { display: "block", lineClamp: 2, fontWeight: 700, fontSize: 96, lineHeight: "100px", letterSpacing: -3, color: "#fff" }, v.name),
      // Not lineClamp: it drops a word that does not fit whole, and that word can be the city. The line is 56px, as
      // e2's place; the 16px above and below, taken back by the margin, keep overflow from cutting tall letters.
      ...(sub ? [h("div", { display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", margin: "-16px 0", fontWeight: 500, fontSize: 48, lineHeight: "88px", color: T2 }, sub)] : []),
    ]),
    div({ position: "absolute", right: EDGE, top: EDGE }, mark(a.markSvg, 96)),
  ]);
}

// ── Fonts ───────────────────────────────────────────────

export type Font = { name: string; data: ArrayBuffer; weight: 500 | 700; style: "normal" };

const FONT_CSS = [
  { name: BRAND, url: "https://api.fontshare.com/v2/css?f[]=satoshi@500,700&display=swap" },
  // An old user agent gets TrueType, which Satori reads; a modern one gets WOFF2, which it does not.
  { name: MONO, url: "https://fonts.googleapis.com/css2?family=Geist+Mono:wght@500;700" },
];
const FONT_TIMEOUT_MS = 4000;

/** Each @font-face's weight and its TrueType URL (protocol-relative ones made https). */
export function fontFaces(css: string): { weight: number; url: string }[] {
  return [...css.matchAll(/@font-face\s*{([^}]*)}/g)].flatMap(([, block]) => {
    const weight = Number(block.match(/font-weight:\s*(\d+)/)?.[1]);
    const url = block.match(/url\(['"]?([^'")]+\.ttf)['"]?\)/)?.[1];
    return weight && url ? [{ weight, url: url.startsWith("//") ? `https:${url}` : url }] : [];
  });
}

async function loadFonts(): Promise<Font[]> {
  const sets = await Promise.all(
    FONT_CSS.map(async ({ name, url }) => {
      const css = await (await fetch(url, { headers: { "user-agent": "Mozilla/4.0" }, signal: AbortSignal.timeout(FONT_TIMEOUT_MS) })).text();
      const faces = fontFaces(css).filter((f) => f.weight === 500 || f.weight === 700);
      if (faces.length !== 2) throw new Error(`${name}: expected weights 500 and 700`);
      return Promise.all(
        faces.map(async (f) => {
          const res = await fetch(f.url, { signal: AbortSignal.timeout(FONT_TIMEOUT_MS) });
          if (!res.ok) throw new Error(`${name} ${f.weight}: ${res.status}`);
          return { name, data: await res.arrayBuffer(), weight: f.weight as 500 | 700, style: "normal" as const };
        }),
      );
    }),
  );
  return sets.flat();
}

let fonts: Promise<Font[]> | null = null;
/**
 * Fetched once per warm instance; a failure is not cached, so the next card tries again. Each card gets its own
 * copies: the library adds the few letters it fetches for a name in another script to the fonts it was given, and
 * would draw the next name with them, with empty boxes for the letters they lack.
 */
export async function cardFonts(): Promise<Font[]> {
  fonts ??= loadFonts().catch((error) => {
    fonts = null;
    throw error;
  });
  return (await fonts).map((font) => ({ ...font, data: font.data.slice(0) }));
}

// ── The cover ───────────────────────────────────────────

const COVER_MAX_BYTES = 5 * 1024 * 1024;
const COVER_TIMEOUT_MS = 4000;
const COVER_TYPES = ["image/jpeg", "image/png"];

/**
 * The cover as a data URI, or null (the card is then E2). `url` has passed allowedCover; this
 * refuses redirects (so the host cannot be left), anything that is not a JPEG or PNG (Satori's
 * formats), and anything over 5 MB.
 */
export async function fetchCover(url: string | null, fetcher: typeof fetch = fetch): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetcher(url, { redirect: "error", signal: AbortSignal.timeout(COVER_TIMEOUT_MS) });
    const type = res.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
    if (!res.ok || !COVER_TYPES.includes(type)) return null;
    if (Number(res.headers.get("content-length") ?? 0) > COVER_MAX_BYTES) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length > COVER_MAX_BYTES) return null;
    return `data:${type};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}
