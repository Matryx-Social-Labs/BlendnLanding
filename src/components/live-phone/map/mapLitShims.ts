/*
 * Stand-ins for the two app modules `mapLit.ts` imports only for its chip text
 * (`lib/home`, `lib/time`): they pull in React Native. The prototype writes its
 * chip lines from its demo data (`demoData.ts`) in the app's formats, so these
 * are never on the drawing path.
 */
export type LiveNow = string
export const liveNowLabel = (bucket: LiveNow | null): string | null => bucket
export const calendarDate = (d: Date, _o?: unknown): string => d.toDateString()
export const eventClock = (d: Date, _zone?: string): string => d.toTimeString().slice(0, 5)
