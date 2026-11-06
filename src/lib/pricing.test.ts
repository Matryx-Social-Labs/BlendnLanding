// node --test src/lib/pricing.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseMarket, MARKETS, notInLine } from "./pricing.ts";
import { handle } from "../../api/geo.ts";

test("a ?country= we price in wins over the IP's country", () => {
  assert.deepEqual(chooseMarket("CA", "IN"), { market: "CA", notIn: null });
  assert.deepEqual(chooseMarket("in", "CA"), { market: "IN", notIn: null });
});

test("a ?country= we don't price in shows India, with a note naming it", () => {
  assert.deepEqual(chooseMarket("DE", "CA"), { market: "IN", notIn: "DE" });
  assert.equal(notInLine("DE"), "Blend'n isn't in Germany yet — showing India. Choose another country above.");
});

test("no ?country=: the IP's country, India with a note if we don't price there", () => {
  assert.deepEqual(chooseMarket(null, "CA"), { market: "CA", notIn: null });
  assert.deepEqual(chooseMarket(null, "US"), { market: "IN", notIn: "US" });
});

test("no answer, or nonsense, is India without a note", () => {
  assert.deepEqual(chooseMarket(null, null), { market: "IN", notIn: null });
  assert.deepEqual(chooseMarket("<script>", "x"), { market: "IN", notIn: null });
});

test("India's prices are billing-plans.ts's, before and with 18% GST", () => {
  const rows = [...MARKETS.IN.organizerPlans!, ...MARKETS.IN.venuePlans!].map((row) => [row.name, row.price, row.note ?? ""]);
  assert.deepEqual(rows, [
    ["Free", "₹0", ""],
    ["Event Insights", "₹499 + GST", "₹589 with 18% GST"],
    ["Analytics, monthly", "₹1,999 + GST", "₹2,359 with 18% GST"],
    ["Analytics, yearly", "₹19,990 + GST", "₹23,588 with 18% GST"],
    ["Listing", "₹0", ""],
    ["Venue Pro, monthly, per venue", "₹2,999 + GST", "₹3,539 with 18% GST"],
    ["Venue Pro, yearly, per venue", "₹29,990 + GST", "₹35,388 with 18% GST"],
  ]);
});

test("Canada has no plan prices to show yet, and links out for tickets", () => {
  assert.equal(MARKETS.CA.organizerPlans, null);
  assert.equal(MARKETS.CA.venuePlans, null);
  assert.equal(MARKETS.CA.ticketing.mode, "external");
});

test("/api/geo returns the country and nothing else, never cached", async () => {
  const found = handle(new Request("https://www.blendn.app/api/geo", { headers: { "x-vercel-ip-country": "CA", "x-forwarded-for": "203.0.113.9" } }));
  assert.equal(found.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await found.json(), { country: "CA" });
  const missing = handle(new Request("https://www.blendn.app/api/geo"));
  assert.deepEqual(await missing.json(), { country: null });
  const junk = handle(new Request("https://www.blendn.app/api/geo", { headers: { "x-vercel-ip-country": "XX1" } }));
  assert.deepEqual(await junk.json(), { country: null });
});
