import React from "react";
import { History, Radio } from "lucide-react";
import { Screen } from "@/components/Screen";

// Word for word from the app: PLUS_FEATURES in the client's lib/plus.ts, NEVER_FOR_SALE in components/ds/NeverForSalePanel.tsx.
const PLUS_FEATURES = [
  { icon: Radio, title: "Stay live while you’re there", detail: "Past the free window, up to 4 hours" },
  { icon: History, title: "Your full night history", detail: "Beyond the last 3 nights" },
];

const NEVER_FOR_SALE = [
  "Seeing who liked you",
  "More asks or board requests than the caps allow",
  "Seeing a venue’s room without going live there",
  "A way round the reveal",
  "Boosting yourself in someone’s Grid",
];

const BlendnPlus = () => (
  <section id="blendn-plus" className="relative py-12 sm:py-16 bg-gray-50" aria-labelledby="blendn-plus-title">
    <div className="section-container">
      <div className="pulse-chip mb-3 sm:mb-4 opacity-0 animate-on-scroll">
        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-pulse-500 text-[#0D0C0C] mr-2">06</span>
        <span>Blend’n+</span>
      </div>
      <h2 id="blendn-plus-title" className="section-title opacity-0 animate-on-scroll">
        Free for the night. Blend’n+ if you want more.
      </h2>
      <p className="section-subtitle opacity-0 animate-on-scroll">
        Everything you need for a night out is free. Blend’n+ is an optional subscription that adds two things. It is
        bought only in the app, and the price is shown in the app and in the App Store or Google Play.
      </p>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_1fr_minmax(0,18rem)] lg:items-start">
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-elegant opacity-0 animate-on-scroll">
          <h3 className="text-xl font-semibold text-gray-900">What Blend’n+ adds</h3>
          <ul className="mt-4 space-y-4">
            {PLUS_FEATURES.map(({ icon: Icon, title, detail }) => (
              <li key={title} className="flex gap-3">
                <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-pulse-200 bg-pulse-50 text-pulse-700">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-medium text-gray-900">{title}</span>
                  <span className="block text-gray-700">{detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div
          className="rounded-2xl border border-gray-200 bg-white p-6 shadow-elegant opacity-0 animate-on-scroll"
          style={{ animationDelay: "56ms" }}
        >
          <h3 className="text-xl font-semibold text-gray-900">Never for sale, on any plan</h3>
          <ul className="mt-4 space-y-2 text-gray-700">
            {NEVER_FOR_SALE.map((item) => (
              <li key={item} className="flex gap-3">
                <span aria-hidden="true" className="text-gray-400">
                  –
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <figure className="opacity-0 animate-on-scroll" style={{ animationDelay: "112ms" }}>
          <div className="rounded-[2.25rem] bg-[#0D0C0C] p-2 shadow-elegant max-w-[18rem] mx-auto">
            <div className="relative overflow-hidden rounded-[1.75rem] aspect-[600/820]">
              <Screen
                name="plus"
                alt="The Blend’n+ screen in the app: what you get, and what is never for sale on any plan."
                sizes="(min-width: 1024px) 272px, 272px"
              />
              <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0D0C0C] to-transparent" />
            </div>
          </div>
          <figcaption className="mt-4 text-center text-sm text-gray-700">The same lists, in the test build</figcaption>
        </figure>
      </div>
    </div>
  </section>
);

export default BlendnPlus;
