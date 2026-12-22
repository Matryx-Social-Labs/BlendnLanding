import React from "react";
import GetTheApp from "@/components/GetTheApp";
import { iphoneBetaOnly, platformsAnswer } from "@/lib/downloads";

const HEADING = "text-4xl sm:text-5xl font-display font-bold mb-4 text-center";
const LEAD = "text-xl text-gray-700 mb-10 text-center max-w-3xl mx-auto";

const JoinTheBeta = () => (
  <>
    <h2 className={HEADING}>Join the beta</h2>
    <p className={LEAD}>
      You’ll get an early build of Blend’n: things will change from one update to the next, and some of it will break. We’re
      starting in Bengaluru.
    </p>

    <div className="max-w-4xl mx-auto rounded-3xl border border-pulse-200 bg-pulse-50 px-6 py-8 sm:px-10 sm:py-10 flex flex-col md:flex-row md:items-center md:justify-between gap-10">
      <div>
        <p className="text-gray-900 text-base sm:text-lg">
          On your iPhone, tap the button. On a computer, point your iPhone’s camera at the code.
        </p>
        <div className="my-6 flex">
          <GetTheApp arrow primaryClassName="cta-primary w-full sm:w-auto" secondaryClassName="button-secondary" note={null} />
        </div>
        <p className="text-gray-700">
          You’ll need TestFlight, Apple’s app for testing new apps. Install it first, then tap or scan again to get Blend’n.
        </p>
      </div>
      {/* Written at build (vite.config.ts). Lazy and hidden: a touch screen never fetches it. */}
      <img
        src="/iphone-qr.svg"
        alt="QR code that opens the Blend’n beta in TestFlight"
        width={185}
        height={185}
        loading="lazy"
        className="hidden [@media(pointer:fine)]:block shrink-0 rounded-2xl ring-1 ring-pulse-200"
      />
    </div>

    <div className="mt-8 max-w-3xl mx-auto space-y-3 text-center text-gray-700">
      <p>Android is coming. There’s no test link yet.</p>
      <p>
        Something odd, confusing or broken? Take a screenshot in the app and send it through TestFlight, or write to{" "}
        <a href="mailto:support@blendn.app" className="text-gray-900 underline underline-offset-2 hover:text-pulse-500 transition-colors">
          support@blendn.app
        </a>
        .
      </p>
    </div>
  </>
);

/** Every other state of downloads.ts: what there is, and the buttons for it. */
const GetTheAppPlain = () => (
  <>
    <h2 className={HEADING}>Get the app</h2>
    {/* The FAQ's answer from its second sentence on: here nobody asked a question to say yes to. */}
    <p className={LEAD}>{platformsAnswer().replace("On iPhone, yes. ", "")}</p>
    <div className="flex flex-col items-center gap-4">
      <GetTheApp arrow primaryClassName="cta-primary" secondaryClassName="button-secondary text-center" noteClassName="text-sm text-gray-600" />
    </div>
  </>
);

const Newsletter = () => (
  <section id="download" className="bg-background py-0">
    <div className="section-container opacity-0 animate-on-scroll">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-center gap-4 mb-6">
          <div className="pulse-chip">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-pulse-500 text-[#0D0C0C] mr-2">06</span>
            <span>Download</span>
          </div>
        </div>

        {iphoneBetaOnly() ? <JoinTheBeta /> : <GetTheAppPlain />}
      </div>
    </div>
  </section>
);

export default Newsletter;
