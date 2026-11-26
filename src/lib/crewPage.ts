/// <reference lib="es2022.intl" />
// The /c/<token> page, for anyone whose link opened a browser instead of the app: no app yet, a desktop,
// or an Android that has not verified the link. The share pages' family (sharePage.ts) wearing the app's
// invite card (board crews/03 A; crew-link-web option C). No script.

import { crewEmblem } from "./crewEmblem.ts";
import type { CrewInvite } from "./crewLink.ts";
import { document, openDock, refusal, storeLinks } from "./sharePage.ts";
import { escapeHtml as x, type Meta } from "./share.ts";

const CSS = `
body{min-height:100vh;background:radial-gradient(420px 420px at 50% 190px,rgba(190,92,113,.34),transparent 70%) no-repeat}
.lock{align-self:center;display:flex;align-items:center;height:44px}
.lock img{display:block;height:30px;width:auto}
.hero{display:flex;flex-direction:column;align-items:center;text-align:center;gap:14px}
.asked{display:inline-flex;align-items:center;gap:8px;max-width:100%;background:var(--surf);border-radius:16px;padding:4px 14px 4px 4px;font-weight:500;font-size:15px;line-height:20px;margin:6px 0 0;overflow-wrap:anywhere}
.face{flex:none;width:24px;height:24px;border-radius:12px;background:#6E62BD;font-weight:700;font-size:12px;line-height:24px;text-align:center}
.hero h1{font-size:32px;line-height:36px;letter-spacing:-.6px}
.hero p{margin:0}
.asked span+span{min-width:0;text-align:left}
.note{overflow-wrap:anywhere}
.hero .of{margin-top:-6px;font-size:15px;line-height:20px;color:var(--t2)}
.hero svg{display:block}
.lock+.refusal{margin-top:6px}
.refusal p{text-wrap:balance}
`;

const page = (meta: Meta, body: string) =>
  document(meta, `<a class="lock" href="/"><img src="/brand/blendn-lockup-dark.svg" alt="Blend&#39;n" width="106" height="30"></a>\n${body}`, CSS);

/** A name's first character, whole: an emoji or a letter with its marks is one. */
const initial = (name: string) => [...new Intl.Segmenter().segment(name)][0].segment.toLocaleUpperCase("en");

const appLink = (token: string) => `blendn://c/${token}`;

export function crewPage(crew: CrewInvite, token: string, meta: Meta, links = storeLinks()): string {
  const by = x(crew.invitedBy);
  return page(
    meta,
    `<div class="hero">
<p class="asked"><span class="face" aria-hidden="true">${x(initial(crew.invitedBy))}</span><span>${by} asked you in</span></p>
${crewEmblem(crew.emblemSeed, 120, "crew")}
<h1>${x(crew.name)}</h1>
<p class="of">Crew of ${crew.size}</p>
</div>
<p class="note">You&#39;ll see who&#39;s in it once you join. Joining also makes you and ${by} friends.</p>
${openDock(appLink(token), links)}
<p class="foot small">Crew links work once and expire after 7 days.</p>`,
  );
}

/** Every dead link, for every reason. No "Open in Blend'n": it would only end here again. */
export const deadCrewPage = (meta: Meta, links = storeLinks()) =>
  page(meta, `${refusal("linkOff", "This invite link doesn&#39;t work any more", "Ask the person who sent it for a new one.")}<div class="dock">${links}</div>`);

/** Our side failed, so nothing is known about the link: it reads as the invite it probably is. */
export const unknownCrewPage = (token: string, meta: Meta, links = storeLinks()) =>
  page(meta, `${refusal("users", "You&#39;ve been asked into a crew", "Open it in Blend&#39;n to see the crew and who asked you.")}${openDock(appLink(token), links)}`);
