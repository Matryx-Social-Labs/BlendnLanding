/** Where the betas are. Set ANDROID_BETA_URL and every "Android beta coming soon" becomes a link. */
export const IOS_BETA_URL = "https://testflight.apple.com/join/V4HRASgg";
export const ANDROID_BETA_URL: string | null = null;

/** Beta links open in a new tab and send no Referer (the invite page's URL carries a token). */
export const NEW_TAB = { target: "_blank", rel: "noopener noreferrer" } as const;
