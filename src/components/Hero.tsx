import React from "react";
import GetTheApp from "@/components/GetTheApp";
import { Highlighter } from "@/components/magicui/highlighter";
import { heroNote } from "@/lib/downloads";

// The people photo the site has always opened with, its overlay baked in (public/hero/).
// src/lib/pageMeta.ts preloads the same srcset and sizes: change them together.
const HERO_PHOTO = {
  srcset: "/hero/hero-photo-414.avif 414w, /hero/hero-photo-828.avif 828w",
  sizes: "(min-width: 640px) 448px, calc(100vw - 48px)",
};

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
            {/* The paint is drawn at random: its svg, made as big as the word, is cut off before a letter of another word.
                Never the word itself: on Apple's systems its tails hang lower than the cut. */}
            Meet the{" "}
            <span className="[&_svg]:!h-full [&_svg]:!w-full [&_svg]:[clip-path:inset(-0.2em_-0.12em_-0.04em)]">
              <Highlighter trigger="visible" delayMs={200}>people</Highlighter>
            </span>{" "}
            at the event you’re{" "}
            <Highlighter action="underline">already at</Highlighter>.
          </h1>

          <p
            style={{ animationDelay: "0.3s" }}
            className="section-subtitle mt-3 sm:mt-6 mb-4 sm:mb-8 leading-relaxed opacity-0 animate-fade-in text-gray-950 font-normal text-base sm:text-lg text-left"
          >
            Check in, see who else is in the room, and talk under a nickname. Free, for adults 18&nbsp;and&nbsp;over.
          </p>

          <div
            className="flex flex-col sm:flex-row sm:items-center gap-4 opacity-0 animate-fade-in"
            style={{ animationDelay: "0.4s" }}
          >
            <GetTheApp
              arrow
              primaryClassName="cta-primary w-full sm:w-auto"
              secondaryClassName="button-secondary w-full sm:w-auto text-center bg-white/70"
              noteClassName="text-sm text-gray-700 text-center sm:text-left text-balance"
              note={heroNote()}
            />
          </div>
        </div>

        <div className="w-full lg:w-1/2">
          <div className="max-w-md mx-auto">
            <div className="hero-photo-settle overflow-hidden rounded-2xl sm:rounded-3xl shadow-2xl bg-dark-900">
              <picture>
                <source type="image/avif" srcSet={HERO_PHOTO.srcset} sizes={HERO_PHOTO.sizes} />
                <source
                  type="image/webp"
                  srcSet="/hero/hero-photo-414.webp 414w, /hero/hero-photo-828.webp 828w"
                  sizes={HERO_PHOTO.sizes}
                />
                <img
                  src="/hero/hero-photo-828.webp"
                  alt="Friends on a night out, raising their glasses to the camera"
                  width={828}
                  height={1021}
                  loading="eager"
                  decoding="async"
                  {...{ fetchpriority: "high" }}
                  className="block w-full h-auto"
                />
              </picture>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
);

export default Hero;
