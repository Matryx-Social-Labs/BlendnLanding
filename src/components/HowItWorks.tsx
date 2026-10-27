import React, { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { PhoneFrame, REAL_SCREENS_CAPTION, Screen, type ScreenName } from "@/components/Screen";

/** `screen: null` is a screen still being captured: it draws MapPending, never a stand-in shot. */
type Step = { key: string; screen: ScreenName | null; title: string; body: string; alt: string };

const STEPS: Step[] = [
  {
    key: "find",
    // TODO(map-hero): the Pulse map with lit buildings, from plans/landing/screens/map-hero/ (its README names the shot).
    screen: null,
    title: "Find what’s on",
    body: "The Pulse is a live map of your city tonight: events and places near you. Say you’re going, and bring a friend if you like.",
    alt: "The Pulse in Blend’n: a live map of the city tonight.",
  },
  {
    key: "check-in",
    screen: "blend-in",
    title: "Check in when you get there",
    body: "Check in at the event and its room opens to you. Say why you’re out tonight: networking, making friends, dating, or just here for the event.",
    alt: "The question Blend’n asks after you check in: why do you go out? Networking, making friends, dating, or just here for the event.",
  },
  {
    key: "room",
    screen: "room",
    title: "Talk to the room",
    body: "Everyone in the room appears under a made-up name. Ask how long the queue is, save someone a seat, find the afters.",
    alt: "An event room in Blend’n: people under made-up names like Cosmic Panda and Quiet Otter talking about seats and the queue.",
  },
  {
    key: "match",
    screen: "match",
    title: "Match when it’s mutual",
    body: "If you both say yes, you can talk one to one, still under your made-up names. You decide if and when to show who you are.",
    alt: "A match in Blend’n: You both said yes. Both people are still anonymous and chatting about the night.",
  },
];

const DESKTOP = "(min-width: 1024px)";

/** Which step is in view. Desktop: the one crossing the middle of the screen. Mobile: the card swiped into the row. */
function useActiveStep(stepRefs: React.MutableRefObject<(HTMLElement | null)[]>, trackRef: React.RefObject<HTMLElement>) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const query = window.matchMedia(DESKTOP);
    let observer: IntersectionObserver | null = null;

    const observe = () => {
      observer?.disconnect();
      const options: IntersectionObserverInit = query.matches
        ? { rootMargin: "-50% 0px -50% 0px" }
        : { root: trackRef.current, threshold: 0.6 };
      observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step));
        });
      }, options);
      stepRefs.current.forEach((el) => el && observer?.observe(el));
    };

    observe();
    query.addEventListener("change", observe);
    return () => {
      query.removeEventListener("change", observe);
      observer?.disconnect();
    };
  }, [stepRefs, trackRef]);

  return active;
}

/** Clearly not a screenshot: a dashed frame saying what goes here. Never ships in place of the map. */
const MapPending = () => (
  <div className="absolute inset-0 flex items-center justify-center bg-[#1a1716] p-6 text-center">
    <div className="rounded-2xl border-2 border-dashed border-white/30 p-4 text-sm text-white/80">
      Placeholder: the Pulse map with lit buildings. The capture is in progress.
    </div>
  </div>
);

/** One step's screen, in a fixed 600:1230 box so nothing shifts while it loads. */
const StepScreen = ({ step, sizes }: { step: Step; sizes: string }) => (
  <div className="relative aspect-[600/1230]">
    {step.screen ? <Screen name={step.screen} alt={step.alt} sizes={sizes} /> : <MapPending />}
  </div>
);

const position = (index: number, active: number) => (index < active ? "before" : index === active ? "active" : "after");

const HowItWorks = () => {
  const stepRefs = useRef<(HTMLElement | null)[]>([]);
  const trackRef = useRef<HTMLOListElement>(null);
  const active = useActiveStep(stepRefs, trackRef);

  const showStep = (index: number) => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    stepRefs.current[index]?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", inline: "center", block: "nearest" });
  };

  return (
    <section id="how-it-works" className="relative py-12 sm:py-16 bg-background" aria-labelledby="how-it-works-title">
      <div className="section-container">
        <div className="pulse-chip mb-3 sm:mb-4 opacity-0 animate-on-scroll">
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-pulse-500 text-[#0D0C0C] mr-2">04</span>
          <span>How it works</span>
        </div>
        <h2 id="how-it-works-title" className="section-title opacity-0 animate-on-scroll">
          One night, four steps
        </h2>
        <p className="section-subtitle opacity-0 animate-on-scroll">
          From finding a plan to meeting someone there. {REAL_SCREENS_CAPTION}.
        </p>

        <div className="mt-8 lg:mt-4 lg:grid lg:grid-cols-2 lg:gap-16">
          {/* Mobile: a row you swipe. Desktop: a column you scroll past while the phone stays put. */}
          <ol
            ref={trackRef}
            className="-mx-4 px-4 flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:px-0 lg:block lg:overflow-visible lg:pb-0"
          >
            {STEPS.map((step, index) => (
              <li
                key={step.key}
                ref={(el) => (stepRefs.current[index] = el)}
                data-step={index}
                aria-current={index === active ? "step" : undefined}
                className="snap-center shrink-0 w-[78%] sm:w-[46%] lg:w-auto lg:min-h-[70vh] lg:flex lg:items-center"
              >
                <div className="w-full">
                  <PhoneFrame className="w-full max-w-[240px] mx-auto mb-5 lg:hidden">
                    <StepScreen step={step} sizes="224px" />
                  </PhoneFrame>
                  <div className="flex items-start gap-4">
                    <span
                      className={cn(
                        "showcase-step-number mt-1 inline-flex shrink-0 items-center justify-center w-8 h-8 rounded-full border text-sm font-semibold",
                        index === active ? "bg-pulse-500 border-pulse-500 text-[#0D0C0C]" : "bg-white border-gray-300 text-gray-700"
                      )}
                    >
                      {index + 1}
                    </span>
                    <div>
                      <h3 className="text-xl sm:text-2xl lg:text-3xl font-display font-bold text-gray-900">{step.title}</h3>
                      <p className="mt-2 text-gray-700 text-base sm:text-lg leading-relaxed max-w-md">{step.body}</p>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-5 flex justify-center gap-2 lg:hidden">
            {STEPS.map((step, index) => (
              <button
                key={step.key}
                type="button"
                onClick={() => showStep(index)}
                aria-label={`Show step ${index + 1}: ${step.title}`}
                aria-current={index === active ? "step" : undefined}
                className="p-2"
              >
                <span
                  className={cn(
                    "showcase-step-number block w-2.5 h-2.5 rounded-full",
                    index === active ? "bg-pulse-500" : "bg-gray-300"
                  )}
                />
              </button>
            ))}
          </div>

          <div className="hidden lg:block">
            <div className="sticky top-[max(6rem,calc(50vh-20rem))]">
              <PhoneFrame className="w-[280px] xl:w-[300px] mx-auto">
                <div className="relative aspect-[600/1230]">
                  {STEPS.map((step, index) => (
                    <div
                      key={step.key}
                      className="showcase-screen absolute inset-0"
                      data-pos={position(index, active)}
                      aria-hidden={index !== active}
                    >
                      <StepScreen step={step} sizes="(min-width: 1280px) 284px, 264px" />
                    </div>
                  ))}
                </div>
              </PhoneFrame>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HowItWorks;
