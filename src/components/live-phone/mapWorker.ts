/*
 * Where maplibre-gl's worker is served from. maplibre-gl 6 finds its worker
 * beside its own module; a bundler moves both, so each site says where it is.
 * Vite: the `?url` import. A Next.js site replaces this file with a public path.
 */
export { default } from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
