import type { BeforeSendEvent } from "@vercel/analytics";

const INVITE_PATH = /^\/([fc])\/[^/]+/;

/**
 * Vercel Analytics' beforeSend. An invite link's path is its token, and a
 * token is a way to reach one person, so analytics gets the route instead:
 * https://www.blendn.app/f/<token> is recorded as /f/:token (a crew's /c/
 * likewise), query and fragment dropped. Every other URL passes through untouched.
 */
export const redactInviteToken = (event: BeforeSendEvent): BeforeSendEvent => {
  const url = new URL(event.url);
  if (!INVITE_PATH.test(url.pathname)) return event;
  return { ...event, url: `${url.origin}${url.pathname.replace(INVITE_PATH, "/$1/:token")}` };
};
