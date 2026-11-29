import React from "react";
import { Link, useParams } from "react-router-dom";
import { Link2, ShieldCheck, UserPlus } from "lucide-react";
import GetTheApp from "@/components/GetTheApp";
import { offerFor } from "@/lib/downloads";

/**
 * https://www.blendn.app/f/<token> — a friend invite, for anyone who opened it
 * in a browser.
 *
 * With the app installed, iOS Universal Links and Android App Links open the
 * app directly and this page never shows (see public/.well-known/). It shows
 * when the app is not installed, when Android has not verified the link yet,
 * or when a desktop browser opens it.
 *
 * It deliberately knows nothing about the token: no request, no name, no
 * "this link has expired". Blend'n has no search so that nobody can learn
 * whether a person uses it, and a page that looked the token up would be the
 * one public place that answered.
 *
 * Built from the hero's parts — the header background, the chip, the display
 * title, the orange pill — so it reads as the same site.
 */

const STEPS = [
  { icon: Link2, title: "A friend sent you this", body: "Their own link. It's the only way anyone reaches them on Blend'n." },
  { icon: UserPlus, title: "Open it in the app", body: "You'll see who sent it, and can ask to be friends. They say yes." },
  { icon: ShieldCheck, title: "Nobody can look you up", body: "There's no search. Friends find each other through links like this one." },
];

const FriendInvite: React.FC = () => {
  const { token = "" } = useParams();
  // Only the shape the app issues goes into the deep link; anything else
  // still gets the page, just not a link built from it.
  const valid = /^[A-Za-z0-9_-]{22}$/.test(token);
  // Off production the beta path follows the visitor, as on the share pages (D-054). This page is never prerendered
  // (src/prerender.tsx), so the browser's user agent is there on the first render.
  const offer = offerFor(typeof navigator === "undefined" ? null : navigator.userAgent, __BETA_PATH__);

  return (
    <main
      className="relative overflow-hidden min-h-[100svh] bg-cover px-4 py-10 sm:py-16"
      style={{ backgroundImage: 'url("/Header-background.webp")', backgroundPosition: "center bottom" }}
    >
      <div className="absolute -top-[10%] -right-[5%] w-1/2 h-[70%] bg-pulse-gradient opacity-20 blur-3xl rounded-full" />

      <div className="relative mx-auto flex max-w-3xl flex-col items-center text-center">
        <Link to="/" aria-label="Blend'n home">
          <img src="/brand/blendn-lockup.svg" alt="Blend'n" className="h-11 w-auto" width={155} height={44} />
        </Link>

        <div className="pulse-chip mt-10 opacity-0 animate-fade-in" style={{ animationDelay: "0.1s" }}>
          <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-pulse-500 text-[#0D0C0C]">
            <UserPlus className="h-3 w-3" />
          </span>
          <span>Friend invite</span>
        </div>

        <h1
          className="section-title mt-4 max-w-xl text-3xl sm:text-5xl leading-tight opacity-0 animate-fade-in"
          style={{ animationDelay: "0.3s" }}
        >
          You&apos;ve been invited to Blend&apos;n
        </h1>

        <p
          className="section-subtitle mt-4 max-w-md text-base sm:text-lg leading-relaxed text-gray-700 opacity-0 animate-fade-in"
          style={{ animationDelay: "0.5s" }}
        >
          A friend wants to add you. Open the link in the app to see who it is.
        </p>

        <div
          className="mt-8 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row opacity-0 animate-fade-in"
          style={{ animationDelay: "0.7s" }}
        >
          {/* Only someone without the app sees this page, so the way to install leads (seo/10a). */}
          <GetTheApp
            primaryClassName="group flex w-full items-center justify-center rounded-full border border-white bg-[#F97316] hover:bg-[#EA6A10] px-6 py-4 text-sm font-bold text-[#0D0C0C] sm:w-auto"
            secondaryClassName="button-secondary w-full bg-white/70 text-center sm:w-auto"
            noteClassName="text-sm text-gray-600"
            offer={offer}
          />
          {valid ? (
            <a href={`blendn://f/${token}`} className="button-secondary w-full bg-white/70 text-center sm:w-auto">
              Already have Blend’n? Open it
            </a>
          ) : null}
        </div>
        {valid ? (
          <p className="mt-3 text-sm text-gray-600">Installed Blend’n? Open this link again and it opens in the app.</p>
        ) : null}

        <ul className="mt-12 grid w-full gap-3 text-left sm:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, body }) => (
            <li key={title} className="glass-card p-5">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-pulse-100 text-pulse-600">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <h2 className="mt-3 font-display text-base font-semibold text-gray-900">{title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-gray-600">{body}</p>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
};

export default FriendInvite;
