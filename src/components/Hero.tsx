import React from "react";
import { ArrowRight } from "lucide-react";
import AndroidBeta from "@/components/AndroidBeta";
import { IOS_BETA_URL, NEW_TAB } from "@/lib/betaLinks";
import { Highlighter } from "@/components/magicui/highlighter";
import { PhoneFrame, REAL_SCREENS_CAPTION, Screen } from "@/components/Screen";

const Hero = () => (
  <section
    className="overflow-hidden relative bg-cover min-h-[100svh] px-3 pt-24 pb-14 md:px-5 md:pt-28 md:pb-20"
    id="hero"
    style={{
      backgroundImage: 'url("/Header-background.webp")',
      backgroundPosition: "center bottom",
      backgroundSize: "cover",
    }}
  >
    <div className="absolute -top-[10%] -right-[5%] w-1/2 h-[70%] bg-pulse-gradient opacity-20 blur-3xl rounded-full"></div>

    <div className="container px-4 sm:px-6 lg:px-8">
      <div className="flex flex-col lg:flex-row gap-10 lg:gap-12 items-center">
        <div className="w-full lg:w-1/2">
          <div className="pulse-chip mb-3 sm:mb-6 opacity-0 animate-fade-in" style={{ animationDelay: "0.1s" }}>
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-pulse-500 text-[#0D0C0C] mr-2">01</span>
            <span>Purpose</span>
          </div>

          <h1
            className="section-title text-3xl sm:text-4xl lg:text-5xl xl:text-6xl leading-tight opacity-0 animate-fade-in"
            style={{ animationDelay: "0.2s" }}
          >
            Blend’n : Where <Highlighter trigger="visible" delayMs={200}>Events</Highlighter>
            <br className="hidden sm:inline" />Meet <Highlighter action="underline">Serendipity</Highlighter>
          </h1>

          <p
            style={{ animationDelay: "0.3s" }}
            className="section-subtitle mt-3 sm:mt-6 mb-4 sm:mb-8 leading-relaxed opacity-0 animate-fade-in text-gray-950 font-normal text-base sm:text-lg text-left"
          >
            Blend’n is a free app for nights out, for adults 18 and over in India and Canada. Find what’s on near you, check in when you get there, and meet the people in the room under a made-up name. You only match when you both say yes.
          </p>

          <div
            className="flex flex-col sm:flex-row sm:items-center gap-4 opacity-0 animate-fade-in"
            style={{ animationDelay: "0.4s" }}
          >
            <a href={IOS_BETA_URL} {...NEW_TAB} className="cta-primary w-full sm:w-auto">
              Get the iOS beta
              <ArrowRight className="cta-arrow ml-2 w-4 h-4" aria-hidden="true" />
            </a>
            <AndroidBeta
              linkClassName="button-secondary w-full sm:w-auto text-center bg-white/70"
              noteClassName="text-sm text-gray-700 text-center sm:text-left"
            />
          </div>
        </div>

        <figure className="w-full lg:w-1/2 opacity-0 animate-fade-in" style={{ animationDelay: "0.3s" }}>
          <PhoneFrame className="w-[240px] sm:w-[280px] xl:w-[300px] mx-auto">
            <Screen
              name="pulse"
              alt="The Pulse in the Blend’n app: a map of the city with tonight’s featured events below it."
              sizes="(min-width: 1280px) 284px, (min-width: 640px) 264px, 224px"
              eager
            />
          </PhoneFrame>
          <figcaption className="mt-4 text-center text-sm text-gray-700">{REAL_SCREENS_CAPTION}</figcaption>
        </figure>
      </div>
    </div>
  </section>
);

export default Hero;
