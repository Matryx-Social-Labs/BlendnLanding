/// <reference types="vite/client" />
/** vite.config.ts: the staging bar's text, empty in production. */
declare const __ENV_BANNER__: string;
/** vite.config.ts: the build's beta path (production, or staging with its Play testing link). */
declare const __BETA_PATH__: import("./lib/downloads").BetaPath;
