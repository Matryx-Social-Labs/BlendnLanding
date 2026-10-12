// The same test the API applies (isUuid in the admin repo's lib/api-input.ts): the app's
// /event/<id> route sends the id to GET /api/mobile/events/<id>, which refuses anything else.
const EVENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The app link for https://www.blendn.app/event/<id>, or null when <id> is not an event id.
 * Only a validated id goes into blendn://, never the raw path segment.
 */
export const eventAppLink = (id: string): string | null => (EVENT_ID.test(id) ? `blendn://event/${id}` : null);
