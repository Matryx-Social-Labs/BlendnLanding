import React from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, CalendarDays } from "lucide-react";
import AndroidBeta from "@/components/AndroidBeta";
import { IOS_BETA_URL, NEW_TAB } from "@/lib/betaLinks";
import { eventAppLink } from "@/lib/eventLink";

/**
 * https://www.blendn.app/event/<id> — an event's public address, the one the
 * organiser dashboard's QR & link tab encodes, for anyone who opened it in a
 * browser.
 *
 * With the app installed, iOS Universal Links and Android App Links open the
 * app's own /event/<id> screen and this page never shows (see
 * public/.well-known/). It shows when the app is not installed, when Android
 * has not verified the link yet, or when a desktop browser opens it.
 *
 * It knows nothing about the event: there is no public event endpoint, so the
 * page cannot name it, and the copy stays generic. An id that is not an event
 * id gets "this link isn't right" and no app link at all.
 *
 * Same parts as FriendInvite, so it reads as the same site.
 */

const Shell: React.FC<{ chip: string; title: string; body: string; children: React.ReactNode }> = ({ chip, title, body, children }) => (
  <main
    id="main"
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
          <CalendarDays className="h-3 w-3" />
        </span>
        <span>{chip}</span>
      </div>

      <h1
        className="section-title mt-4 max-w-xl text-3xl sm:text-5xl leading-tight opacity-0 animate-fade-in"
        style={{ animationDelay: "0.3s" }}
      >
        {title}
      </h1>

      <p
        className="section-subtitle mt-4 max-w-md text-base sm:text-lg leading-relaxed text-gray-700 opacity-0 animate-fade-in"
        style={{ animationDelay: "0.5s" }}
      >
        {body}
      </p>

      {children}
    </div>
  </main>
);

const EventLink: React.FC = () => {
  const { id = "" } = useParams();
  const appLink = eventAppLink(id);

  if (!appLink)
    return (
      <Shell
        chip="Event link"
        title="This link isn't right"
        body="It isn't the address of an event. Check you have all of it, or ask whoever shared it to send it again."
      >
        <Link to="/" className="button-secondary mt-8 w-full bg-white/70 text-center sm:w-auto">
          Go to blendn.app
        </Link>
      </Shell>
    );

  return (
    <Shell
      chip="Event"
      title="Someone shared an event with you"
      body="Open it in the Blend'n app to see what's on, when and where."
    >
      <div
        className="mt-8 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row opacity-0 animate-fade-in"
        style={{ animationDelay: "0.7s" }}
      >
        <a
          href={appLink}
          className="group flex w-full items-center justify-center rounded-full border border-white bg-[#F97316] hover:bg-[#EA6A10] px-6 py-4 text-sm font-bold text-[#0D0C0C] sm:w-auto"
        >
          Open in Blend&apos;n
          <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
        </a>
        <a href={IOS_BETA_URL} {...NEW_TAB} className="button-secondary w-full bg-white/70 text-center sm:w-auto">
          Don&apos;t have it yet? Get the iOS beta
        </a>
      </div>
      <AndroidBeta
        linkClassName="button-secondary mt-3 w-full bg-white/70 text-center sm:w-auto"
        noteClassName="mt-3 text-sm text-gray-600"
      />
    </Shell>
  );
};

export default EventLink;
