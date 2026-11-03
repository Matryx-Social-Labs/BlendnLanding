// Each page's link preview: its <head> and its 1200x630 card. The one place to edit either.
//
// Link previews (WhatsApp, iMessage, X, LinkedIn, Slack, Facebook) come from crawlers
// that never run the app, so every page needs its own HTML file:
//   - vite.config.ts writes dist/<file> for each page from the built index.html;
//   - vercel.json routes each path to its file (pageMeta.test.ts holds them in step);
//   - scripts/render-og.mjs renders public/og/<image> from design/og/cards.html for each page with a card.
// No JSX and no "@/" imports, so Node and vite.config.ts can load this as it is.

export const SITE = "https://www.blendn.app";
export const DEFAULT_IMAGE = "og-default.png";

export type PageMeta = {
  /** The route in src/App.tsx; ":token" and ":id" stand for any segment. */
  path: string;
  /** The file in dist/ that vercel.json serves for the path. */
  file: string;
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  /** The card's text. A page without one shares the default card. */
  card?: { headline: string; subline: string };
  /** In public/og/. */
  image: string;
  noindex: boolean;
  /** og:url and canonical. */
  url?: string;
  /** Images above the fold, fetched before the app asks for them: a URL, or a responsive set
   *  (the same srcset, sizes and type as the <img> it is for, so the browser fetches one file, once). */
  preload: (string | { srcset: string; sizes: string; type: string })[];
};

export const PAGES: PageMeta[] = [
  {
    path: "/",
    file: "index.html",
    title: "Blend'n: Where events meet serendipity",
    description:
      "Blend'n is a free app for nights out in India and Canada, for adults 18+. Find what's on, check in when you get there, and meet the people in the room under a made-up name.",
    ogTitle: "Blend'n: Where events meet serendipity",
    ogDescription:
      "A free app for nights out. Find what's on, check in when you get there, and meet the people in the room under a made-up name.",
    card: { headline: "Where events meet serendipity", subline: "Discover events in your city and meet the people who are there." },
    image: DEFAULT_IMAGE,
    noindex: false,
    url: `${SITE}/`,
    preload: [
      "/Header-background.webp",
      // The hero photo (HERO_PHOTO in src/components/Hero.tsx), the largest thing on the first screen.
      {
        srcset: "/hero/hero-photo-414.avif 414w, /hero/hero-photo-828.avif 828w",
        sizes: "(min-width: 640px) 448px, calc(100vw - 48px)",
        type: "image/avif",
      },
    ],
  },
  {
    path: "/privacy",
    file: "privacy.html",
    title: "Privacy policy · Blend'n",
    description:
      "What Blend'n collects, who can see it, how long we keep it and what you can do about it. Rooms are anonymous by default, but not invisible.",
    ogTitle: "Blend'n privacy policy",
    ogDescription: "What we collect, who can see it, how long we keep it and what you can do about it.",
    card: { headline: "Privacy policy", subline: "What Blend'n collects, who sees it, and your rights." },
    image: "og-privacy.png",
    noindex: false,
    url: `${SITE}/privacy`,
    preload: [],
  },
  {
    path: "/community-guidelines",
    file: "community-guidelines.html",
    title: "Community guidelines · Blend'n",
    description:
      "The rules for rooms, check-ins, messages and photos on Blend'n, how moderation works, and how to report or block someone.",
    ogTitle: "Blend'n community guidelines",
    ogDescription: "Anonymous rooms, real people. The rules for rooms, check-ins, messages and photos, and how to report someone.",
    card: { headline: "Community guidelines", subline: "Anonymous rooms, real people. How to keep Blend'n kind and safe." },
    image: "og-guidelines.png",
    noindex: false,
    url: `${SITE}/community-guidelines`,
    preload: [],
  },
  {
    path: "/delete-account",
    file: "delete-account.html",
    title: "Delete your Blend'n account",
    description:
      "Delete your Blend'n account in the app or by email. What's deleted straight away, what's kept and why, and how to delete some data but keep your account.",
    ogTitle: "Delete your Blend'n account",
    ogDescription: "In the app or by email: what's deleted straight away, and what's kept and why.",
    card: { headline: "Delete your Blend'n account", subline: "In the app or by email. What's deleted, and what's kept and why." },
    image: "og-delete-account.png",
    noindex: false,
    url: `${SITE}/delete-account`,
    preload: [],
  },
  {
    path: "/terms",
    file: "terms.html",
    title: "Terms of use · Blend'n",
    description: "The terms for using Blend'n: your account, what you post, how we moderate, and how disputes are resolved.",
    ogTitle: "Blend'n terms of use",
    ogDescription: "The terms for using Blend'n: your account, what you post, and how we moderate.",
    card: { headline: "Terms of use", subline: "The terms for using Blend'n." },
    image: "og-terms.png",
    noindex: false,
    url: `${SITE}/terms`,
    preload: [],
  },
  {
    path: "/help",
    file: "help.html",
    title: "Help center · Blend'n",
    description:
      "Answers about checking in, rooms, matches, friends, crews, Blend'n+ and your account, and how to contact support. Blend'n is in India and Canada.",
    ogTitle: "Blend'n help center",
    ogDescription: "Checking in, rooms, matches, friends, crews, Blend'n+ and your account, and how to reach us.",
    card: { headline: "Help center", subline: "Answers about check-ins, rooms, matches and your account." },
    image: "og-help.png",
    noindex: false,
    url: `${SITE}/help`,
    preload: [],
  },
  {
    path: "/safety",
    file: "safety.html",
    title: "Safety · Blend'n",
    description:
      "How Blend'n keeps rooms safe, how to report or block someone, tips for meeting in person, and emergency numbers: 112 in India, 911 in Canada.",
    ogTitle: "Safety on Blend'n",
    ogDescription: "How we keep rooms safe, how to report or block someone, and who to call: 112 in India, 911 in Canada.",
    card: { headline: "Safety on Blend'n", subline: "How we keep rooms safe, how to report, and who to call." },
    image: "og-safety.png",
    noindex: false,
    url: `${SITE}/safety`,
    preload: [],
  },
  {
    path: "/about",
    file: "about.html",
    title: "About · Blend'n",
    description:
      "Blend'n is a free app for nights out in India and Canada, built by Matrix Social Labs (Matryx Social Labs Private Limited), based in Bengaluru.",
    ogTitle: "About Blend'n",
    ogDescription: "A free app for nights out in India and Canada, built by Matrix Social Labs in Bengaluru.",
    card: { headline: "About Blend'n", subline: "A free app for nights out, built in Bengaluru." },
    image: "og-about.png",
    noindex: false,
    url: `${SITE}/about`,
    preload: [],
  },
  {
    path: "/contact",
    file: "contact.html",
    title: "Contact · Blend'n",
    description:
      "Contact Blend'n: support@blendn.app, +91 81972 83344, our registered office in Bengaluru and our grievance officer.",
    ogTitle: "Contact Blend'n",
    ogDescription: "Email, phone, our registered office in Bengaluru and our grievance officer.",
    card: { headline: "Contact Blend'n", subline: "Email, phone, our office and our grievance officer." },
    image: "og-contact.png",
    noindex: false,
    url: `${SITE}/contact`,
    preload: [],
  },
  {
    path: "/pricing",
    file: "pricing.html",
    title: "Pricing · Blend'n",
    description:
      "Blend'n is free for attendees. Plans for organizers and venues, the booking fee on tickets, and Blend'n+, by country: India and Canada.",
    ogTitle: "Blend'n pricing",
    ogDescription: "Free for attendees. Plans for organizers and venues, ticket fees and Blend'n+, by country.",
    card: { headline: "Pricing", subline: "Free for attendees. Plans for organizers and venues." },
    image: "og-pricing.png",
    noindex: false,
    url: `${SITE}/pricing`,
    preload: [],
  },
  {
    path: "/refund-policy",
    file: "refund-policy.html",
    title: "Refund and cancellation policy · Blend'n",
    description:
      "Refunds on Blend'n: tickets when an event is cancelled or under the organizer's policy, organizer and venue plans, and Blend'n+.",
    ogTitle: "Blend'n refund and cancellation policy",
    ogDescription: "Tickets, organizer and venue plans, and Blend'n+: when you get a refund and how to ask.",
    card: { headline: "Refunds and cancellation", subline: "Tickets, plans and Blend'n+: when you get money back." },
    image: "og-refund-policy.png",
    noindex: false,
    url: `${SITE}/refund-policy`,
    preload: [],
  },
  {
    path: "/shipping",
    file: "shipping.html",
    title: "Shipping and delivery · Blend'n",
    description:
      "Nothing is shipped: tickets arrive in the Blend'n app and by email, and plans and Blend'n+ switch on as soon as they are paid.",
    ogTitle: "Blend'n shipping and delivery",
    ogDescription: "Nothing is shipped: tickets arrive in the app, plans and Blend'n+ switch on when paid.",
    card: { headline: "Shipping and delivery", subline: "Everything is digital. Here is how it reaches you." },
    image: "og-shipping.png",
    noindex: false,
    url: `${SITE}/shipping`,
    preload: [],
  },
  // Every /f/<token> link gets this file, so nothing in it may depend on the token: no og:url
  // or canonical (either would point a crawler at a different page than the one shared).
  {
    path: "/f/:token",
    file: "invite.html",
    title: "You're invited to Blend'n",
    description: "A friend wants to add you on Blend'n. Open the link in the app to see who it is.",
    ogTitle: "You're invited to Blend'n",
    ogDescription: "A friend wants to add you. Open the link in the app to see who it is.",
    card: { headline: "You're invited to Blend'n", subline: "A friend wants to add you." },
    image: "og-invite.png",
    noindex: true,
    preload: ["/Header-background.webp"],
  },
  // /event/<id>, /e/<id> and /v/<id> are not here: api/share.ts renders each one with its own
  // tags (src/lib/share.ts). public/og/og-event-link.png stays as their fallback card.
  // Reached from an email, never shared; they just shouldn't advertise the home page.
  {
    path: "/unsubscribe",
    file: "unsubscribe.html",
    title: "Unsubscribe · Blend'n",
    description: "Take your address off the Blend'n mailing list.",
    ogTitle: "Unsubscribe · Blend'n",
    ogDescription: "Take your address off the Blend'n mailing list.",
    image: DEFAULT_IMAGE,
    noindex: true,
    url: `${SITE}/unsubscribe`,
    preload: [],
  },
  {
    path: "/unsubscribe-success",
    file: "unsubscribe-success.html",
    title: "Unsubscribed · Blend'n",
    description: "Your address is off the Blend'n mailing list.",
    ogTitle: "Unsubscribed · Blend'n",
    ogDescription: "Your address is off the Blend'n mailing list.",
    image: DEFAULT_IMAGE,
    noindex: true,
    url: `${SITE}/unsubscribe-success`,
    preload: [],
  },
];

/** Pages a search engine should list: indexable, at a fixed path. The sitemap and the prerender read this. */
export const INDEXED = (): PageMeta[] => PAGES.filter((page) => !page.noindex && !page.path.includes(":"));

/** The app, on the home page only. Free; no store link while there is no public listing. */
const MOBILE_APPLICATION = {
  "@context": "https://schema.org",
  "@type": "MobileApplication",
  name: "Blend'n",
  url: `${SITE}/`,
  description:
    "A free app for nights out in India and Canada, for adults 18+. Find what's on, check in when you get there, and meet the people in the room under a made-up name.",
  operatingSystem: "iOS",
  applicationCategory: "SocialNetworkingApplication",
  isAccessibleForFree: true,
  offers: [
    { "@type": "Offer", price: "0", priceCurrency: "INR" },
    { "@type": "Offer", price: "0", priceCurrency: "CAD" },
  ],
  publisher: { "@id": `${SITE}/#organization` },
};

/** Home > this page, for every other indexed page. */
const breadcrumbs = (page: PageMeta) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Blend'n", item: `${SITE}/` },
    { "@type": "ListItem", position: 2, name: page.title.split(" · ")[0], item: page.url },
  ],
});

/** Structured data for a page's <head>, beside the site-wide Organization and WebSite in index.html. */
export function pageSchema(page: PageMeta): object | null {
  if (page.path === "/") return MOBILE_APPLICATION;
  return INDEXED().includes(page) ? breadcrumbs(page) : null;
}

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** The tags of <head> that differ from page to page. */
export function pageHead(page: PageMeta): string {
  const image = `${SITE}/og/${page.image}`;
  const tags = [
    `<title>${escape(page.title)}</title>`,
    `<meta name="description" content="${escape(page.description)}" />`,
    `<meta name="robots" content="${page.noindex ? "noindex, nofollow" : "index, follow"}" />`,
    page.url && `<link rel="canonical" href="${page.url}" />`,
    `<meta property="og:type" content="website" />`,
    page.url && `<meta property="og:url" content="${page.url}" />`,
    `<meta property="og:site_name" content="Blend'n" />`,
    `<meta property="og:title" content="${escape(page.ogTitle)}" />`,
    `<meta property="og:description" content="${escape(page.ogDescription)}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:type" content="image/png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escape(page.ogTitle)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escape(page.ogTitle)}" />`,
    `<meta name="twitter:description" content="${escape(page.ogDescription)}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    `<meta name="twitter:image:alt" content="${escape(page.ogTitle)}" />`,
    pageSchema(page) &&
      `<script type="application/ld+json">${JSON.stringify(pageSchema(page)).replace(/</g, "\\u003c")}</script>`,
    ...page.preload.map((image) =>
      typeof image === "string"
        ? `<link rel="preload" as="image" href="${image}" />`
        : `<link rel="preload" as="image" type="${image.type}" imagesrcset="${image.srcset}" imagesizes="${image.sizes}" fetchpriority="high" />`
    ),
  ];
  return tags.filter(Boolean).join("\n    ");
}
