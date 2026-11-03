import React, { startTransition, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import DocPage from "@/components/DocPage";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { chooseMarket, countryCode, DEFAULT_MARKET, MARKETS, notInLine, type Choice, type MarketCode, type PriceRow } from "@/lib/pricing";

const LAST_UPDATED = "3 November 2026";

/** A wide table scrolls sideways in its own box on a phone, as on the Markdown pages. */
const Prices: React.FC<{ caption: string; rows: PriceRow[] }> = ({ caption, rows }) => (
  <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
    <table>
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Plan</th>
          <th scope="col">Price</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.name}>
            <td>
              {row.name}
              {row.detail ? <span className="block text-sm text-gray-500">{row.detail}</span> : null}
            </td>
            <td className="whitespace-nowrap">
              {row.price}
              {row.note ? <span className="block text-sm text-gray-500">{row.note}</span> : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const ComingSoon: React.FC<{ what: string; country: string }> = ({ what, country }) => (
  <p>
    <strong>Coming soon.</strong> {what} for {country} aren't on sale yet.
  </p>
);

/**
 * /pricing, per country (src/lib/pricing.ts). It renders India first, as the prerender does, then
 * takes `?country=`, or failing that the visitor's country from /api/geo (api/geo.ts). Choosing a
 * country puts it in the URL, so a link opens on it; nothing else is remembered.
 */
const PricingPage: React.FC = () => {
  const [, setSearchParams] = useSearchParams();
  const [choice, setChoice] = useState<Choice>({ market: DEFAULT_MARKET, notIn: null });
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    const asked = countryCode(new URLSearchParams(window.location.search).get("country"));
    // A transition, so an update never reaches the prerendered HTML before it has hydrated (see App.tsx).
    if (asked) return startTransition(() => setChoice(chooseMarket(asked, null)));
    let live = true;
    fetch("/api/geo")
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { country?: unknown } | null) => {
        const geo = typeof body?.country === "string" ? body.country : null;
        if (live) startTransition(() => setChoice(chooseMarket(null, geo)));
      })
      .catch(() => {}); // No answer: India, as already shown.
    return () => {
      live = false;
    };
  }, []);

  const choose = (code: string) => {
    const market = MARKETS[code as MarketCode];
    setChoice({ market: market.code, notIn: null });
    setAnnouncement(`Showing prices for ${market.name}.`);
    setSearchParams({ country: market.code }, { replace: true, preventScrollReset: true });
  };

  const market = MARKETS[choice.market];
  const { ticketing } = market;

  return (
    <DocPage title="Pricing" lastUpdated={LAST_UPDATED}>
      <div className="not-prose mb-8 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <Label htmlFor="pricing-country" className="text-base text-gray-900">
          Country
        </Label>
        <Select value={market.code} onValueChange={choose}>
          <SelectTrigger id="pricing-country" className="w-full sm:w-64">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.values(MARKETS).map((option) => (
              <SelectItem key={option.code} value={option.code}>
                {option.name} ({option.currency})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <p role="status" className={choice.notIn ? "text-gray-600" : "sr-only"}>
        {choice.notIn ? notInLine(choice.notIn) : announcement}
      </p>

      <h2>For attendees</h2>
      <p>
        Blend'n is free: finding what's on, checking in, talking to the room and matching. You pay only for a ticket to a
        paid event, and for Blend'n+ if you want it.
      </p>

      <h2>Blend'n+</h2>
      <p>
        An optional subscription for attendees, or a one-off 24-hour Night Pass. It lets you stay live where you are past
        the free window, up to 4 hours, and keeps your full night history beyond the last 3 nights. It is bought in the
        Blend'n app through the App Store or Google Play, and its prices are shown in the app, in your store's currency.
      </p>

      <h2>Organizers</h2>
      {market.organizerPlans ? (
        <Prices caption={`Plans for organizers in ${market.name}`} rows={market.organizerPlans} />
      ) : (
        <ComingSoon what="Organizer plans" country={market.name} />
      )}
      {market.organizerPlans ? (
        <p>
          Analytics is free for a new organization until 30 days after its first event with at least 5 people checked
          in, and that event's analytics stay free for good. Monthly and yearly plans renew until cancelled.
        </p>
      ) : null}

      <h2>Venues</h2>
      {market.venuePlans ? (
        <Prices caption={`Plans for venues in ${market.name}`} rows={market.venuePlans} />
      ) : (
        <ComingSoon what="Venue plans" country={market.name} />
      )}
      {market.venuePlans ? <p>Venue Pro can be bought once the venue has four weeks of data.</p> : null}

      <h2>Tickets</h2>
      <p>Free events stay free.</p>
      {ticketing.mode === "native" ? (
        <>
          <p>
            On a paid ticket bought through Blend'n, the buyer pays a booking fee on top of the ticket price, and the
            organizer receives the full ticket price, unless they choose to pay the fee themselves. The fee depends on
            how many tickets the event has sold:
          </p>
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table>
              <caption className="sr-only">Booking fee in {market.name}</caption>
              <thead>
                <tr>
                  <th scope="col">Ticket</th>
                  <th scope="col">Booking fee</th>
                </tr>
              </thead>
              <tbody>
                {ticketing.feeRows.map((row) => (
                  <tr key={row.tickets}>
                    <td>{row.tickets}</td>
                    <td>{row.rate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            The fee is at least {ticketing.minimum} per paid ticket, {ticketing.extras}. Some events carry a lower rate.
            The exact booking fee is always shown before you pay.
          </p>
        </>
      ) : (
        <p>{ticketing.line}</p>
      )}

      <h2>Taxes</h2>
      <p>{market.taxLine}</p>
      <p>
        Refunds and cancellations: see our <a href="/refund-policy">refund and cancellation policy</a>.
      </p>
    </DocPage>
  );
};

export default PricingPage;
