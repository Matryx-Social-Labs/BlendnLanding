// What Blend'n costs, per country: the one table /pricing reads. Adding a country is one entry in MARKETS.
// No JSX and no "@/" imports, so src/lib/pricing.test.ts runs this under plain Node.
//
// The figures are copied from the dashboard, which is what charges them (blendn-admin, origin/dev):
//   - plans: lib/billing-plans.ts (`listRupees`, `GST_RATE_PERCENT`); INR only, there is no CAD price there yet;
//   - ticketing: the `markets` rows in prisma/migrations/20261102120000_ticketing_phase1 (slabs 1/101/501 at
//     500/350/200 bps, IN minimum 1000 paise, GST 1800 bps on the fee; CA `external`).
// A price changed there must be changed here.

export type MarketCode = "IN" | "CA";

export type PriceRow = { name: string; detail?: string; price: string; note?: string };

export type Ticketing =
  | { mode: "native"; feeRows: { tickets: string; rate: string }[]; minimum: string; extras: string }
  | { mode: "external"; line: string };

export type Market = {
  code: MarketCode;
  name: string;
  currency: string;
  /** Null: nothing is sold in this currency yet ("Coming soon"). */
  organizerPlans: PriceRow[] | null;
  venuePlans: PriceRow[] | null;
  ticketing: Ticketing;
  taxLine: string;
};

const GST_RATE_PERCENT = 18;

const inr = (amount: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);

/** "₹1,999 + GST", and what is charged with GST in (rounded to the rupee, as billing-plans.ts's grossRupees). */
const plusGst = (listRupees: number) => ({
  price: `${inr(listRupees)} + GST`,
  note: `${inr(Math.round((listRupees * (100 + GST_RATE_PERCENT)) / 100))} with ${GST_RATE_PERCENT}% GST`,
});

export const MARKETS: Record<MarketCode, Market> = {
  IN: {
    code: "IN",
    name: "India",
    currency: "INR",
    organizerPlans: [
      { name: "Free", detail: "Events, GPS check-in, live headcount, room chat and each event's own numbers", price: inr(0) },
      { name: "Event Insights", detail: "Deeper analytics for one event, for good. A single payment", ...plusGst(499) },
      { name: "Analytics, monthly", detail: "Every Event Insights feature for every event, plus return rates and comparisons", ...plusGst(1_999) },
      { name: "Analytics, yearly", ...plusGst(19_990) },
    ],
    venuePlans: [
      { name: "Listing", detail: "Listing a venue on Blend'n", price: inr(0) },
      { name: "Venue Pro, monthly, per venue", detail: "12 months of guests by day and time, regulars and returning share", ...plusGst(2_999) },
      { name: "Venue Pro, yearly, per venue", ...plusGst(29_990) },
    ],
    ticketing: {
      mode: "native",
      feeRows: [
        { tickets: "Tickets 1–100 of an event", rate: "5% of the ticket price" },
        { tickets: "Tickets 101–500", rate: "3.5%" },
        { tickets: "Ticket 501 onwards", rate: "2%" },
      ],
      minimum: inr(10),
      extras: "plus GST on the fee, and payment processing at cost",
    },
    taxLine: "Prices are in Indian rupees and exclude GST unless stated.",
  },
  CA: {
    code: "CA",
    name: "Canada",
    currency: "CAD",
    organizerPlans: null,
    venuePlans: null,
    ticketing: {
      mode: "external",
      line: "Tickets aren't sold through Blend'n in Canada yet. Organizers link their own ticket page (Eventbrite, Showpass…), with no Blend'n fee, and the ticket site's own prices and policies apply.",
    },
    taxLine: "Plans for Canada will be priced in Canadian dollars.",
  },
};

export const DEFAULT_MARKET: MarketCode = "IN";

const isMarket = (code: string): code is MarketCode => Object.prototype.hasOwnProperty.call(MARKETS, code);

/** An ISO 3166 alpha-2 code, upper-cased, or null. Anything else (a typo, a header Vercel left out) is no country. */
export function countryCode(value: string | null | undefined): string | null {
  const code = value?.trim().toUpperCase() ?? "";
  return /^[A-Z]{2}$/.test(code) ? code : null;
}

/** "Germany" for "DE", in English; the code itself if the runtime has no name for it. */
export function countryName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

export type Choice = { market: MarketCode; /** A country we don't price in, that asked: say so. */ notIn: string | null };

/**
 * Which country /pricing opens on: a `?country=` beats the visitor's IP country, either one we price
 * in is taken, one we don't falls back to India with a note, and no answer at all is India, quietly.
 */
export function chooseMarket(query: string | null, geo: string | null): Choice {
  const asked = countryCode(query) ?? countryCode(geo);
  if (!asked) return { market: DEFAULT_MARKET, notIn: null };
  return isMarket(asked) ? { market: asked, notIn: null } : { market: DEFAULT_MARKET, notIn: asked };
}

export const notInLine = (code: string) =>
  `Blend'n isn't in ${countryName(code)} yet — showing ${MARKETS[DEFAULT_MARKET].name}. Choose another country above.`;
