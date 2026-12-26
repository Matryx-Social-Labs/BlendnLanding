// Where Blend'n can be downloaded. Release day (ops/13c step 3) is one line: set IOS_STORE_URL or ANDROID_STORE_URL,
// merge, and every button, the FAQ, the share pages and the App Store banner follow. Nothing reads these four
// values but downloadState (src/lib/downloads.test.ts checks). By hand, in the same change: the tests that pin today
// (availability.test.ts, downloads.test.ts) and the words in content/help.md, content/privacy.md and public/llms.txt.
const IOS_STORE_URL: string | null = null;
const ANDROID_STORE_URL: string | null = null;
const IOS_BETA_URL: string | null = "https://testflight.apple.com/join/V4HRASgg";
const ANDROID_BETA_URL: string | null = null;

export type Platform = "ios" | "android";
export type Download = { platform: Platform; state: "store" | "beta" | "soon"; url: string | null; label: string };

const URLS = { ios: [IOS_STORE_URL, IOS_BETA_URL], android: [ANDROID_STORE_URL, ANDROID_BETA_URL] } as const;
const STORE_NAME = { ios: "the App Store", android: "Google Play" } as const;
const STORE_LABEL = { ios: "Download on the App Store", android: "Get it on Google Play" } as const;
const NAME = { ios: "iPhone", android: "Android" } as const;

/** The store link once there is one, else the beta, else "coming soon" with no link. */
export function downloadState(platform: Platform, store = URLS[platform][0], beta = URLS[platform][1]): Download {
  if (store) return { platform, state: "store", url: store, label: STORE_LABEL[platform] };
  if (beta) return { platform, state: "beta", url: beta, label: `Join the ${NAME[platform]} beta` };
  return { platform, state: "soon", url: null, label: `Coming soon to ${STORE_NAME[platform]}` };
}

/** Safari's App Store banner, from the listing's id; none until the App Store link is set. */
export function appStoreMeta(ios = downloadState("ios")): string | null {
  const id = ios.state === "store" && ios.url?.match(/\/id(\d+)/)?.[1];
  return id ? `<meta name="apple-itunes-app" content="app-id=${id}" />` : null;
}

const ALL = (): Download[] => [downloadState("ios"), downloadState("android")];

/** The links to show, a store before a beta. The first is the one a single button offers. */
export const downloadLinks = (all = ALL()): Download[] =>
  all.filter((d) => d.url).sort((a, b) => Number(b.state === "store") - Number(a.state === "store"));

/** The stores without a listing yet. */
const unlisted = (all: Download[]) => all.filter((d) => d.state !== "store").map((d) => STORE_NAME[d.platform]);

/** "Coming soon to the App Store and Google Play" for the stores without a listing; null once both have one. */
export function comingSoon(all = ALL()): string | null {
  const stores = unlisted(all);
  return stores.length ? `Coming soon to ${stores.join(" and ")}` : null;
}

const SENTENCE = {
  ios: { store: "On iPhone, get Blend’n from the App Store.", beta: "On iPhone, yes. Join the beta through TestFlight, Apple’s app for testing new apps. You’ll get an early build, and things will change between updates.", soon: "The iPhone app is coming soon." },
  android: { store: "On Android, get it from Google Play.", beta: "On Android, the beta is open now.", soon: "Android is coming." },
} as const;

/** The FAQ's "iPhone or Android?" answer, from the same state as the buttons. */
export function platformsAnswer(all = ALL()): string {
  const stores = unlisted(all);
  const notYet = stores.length ? [`Blend’n is not in ${stores.join(" or ")} yet.`] : [];
  return [...all.map((d) => SENTENCE[d.platform][d.state]), ...notYet].join(" ");
}

/** The note beside the hero's button: an early build while there is only a beta, where it starts, and the platforms with no link yet. */
export function heroNote(all = ALL()): string {
  const states = all.map((d) => d.state);
  const early = states.includes("beta") && !states.includes("store");
  return [early ? "An early build, Bengaluru first." : "Bengaluru first.", ...all.filter((d) => d.state === "soon").map((d) => SENTENCE[d.platform].soon)].join(" ");
}

/** The beta is open on iPhone and Android has no link: the one state the "Join the beta" section is written for. */
export const iphoneBetaOnly = ([ios, android] = ALL()): boolean => ios.state === "beta" && android.state === "soon";

/**
 * Off production only (D-054): the Play testing link for Android visitors, from the ANDROID_BETA_URL environment variable
 * (Vercel, Preview scope). It is read here because this file is the one place store links come from. Only an
 * https://play.google.com/ link counts; anything else is unset, and is logged by name, never by value.
 */
export function androidBetaFrom(env: Record<string, string | undefined>): string | null {
  const raw = env.ANDROID_BETA_URL?.trim();
  if (!raw) return null;
  const url = URL.parse(raw);
  if (url?.protocol === "https:" && url.hostname === "play.google.com" && !url.username && !url.password && !url.port) return url.href;
  console.warn("ANDROID_BETA_URL is not an https://play.google.com/ link: ignored");
  return null;
}

/** What a build knows about the beta path: production is one page for everyone; elsewhere the Android link, if any. */
export type BetaPath = { production: boolean; androidBeta: string | null };
export const betaPathFrom = (env: Record<string, string | undefined>, production: boolean): BetaPath => ({
  production,
  androidBeta: production ? null : androidBetaFrom(env),
});

/**
 * The downloads to offer one visitor. Production: every platform, the same for everyone. Elsewhere (D-054) an iPhone,
 * iPad or iPod gets iOS only, an Android Android only (its beta from the build, else none), anything else both.
 */
export function offerFor(ua: string | null, { production, androidBeta }: BetaPath): Download[] {
  const ios = !production && /iPhone|iPad|iPod/.test(ua ?? "");
  const android = !production && !ios && /Android/.test(ua ?? "");
  // undefined, not null: no link leaves the Android beta above in place.
  const androidLink = downloadState("android", undefined, androidBeta ?? undefined);
  return [...(android ? [] : [downloadState("ios")]), ...(ios ? [] : [androidLink])];
}

/**
 * A Google Play listing link carrying an install referrer (seo/21), which Play hands the app on its first launch. Only a
 * listing passes one on: the testing opt-in link, TestFlight and the App Store are returned as they are.
 */
export function withPlayReferrer(url: string, referrer: string | null): string {
  const play = URL.parse(url);
  if (!referrer || play?.origin !== "https://play.google.com" || play.pathname !== "/store/apps/details") return url;
  play.searchParams.set("referrer", referrer);
  return play.href;
}

/** Download links open in a new tab and send no Referer (the invite page's URL carries a token). */
export const NEW_TAB = { target: "_blank", rel: "noopener noreferrer" } as const;
