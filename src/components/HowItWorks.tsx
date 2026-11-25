import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
// Below the fold: the phone and its motion code load with the section, not with the page.
const LiveSteps = lazy(() => import("@/components/LiveSteps"));
import type { StepId } from "@/components/live-phone/LivePhone";

/** The app rebuilt in a phone (src/components/live-phone): its own tokens, words and motion, with invented data. */
const LIVE_CAPTION = "Interactive preview of the app";

type Step = { key: string; screen: StepId; title: string; body: string; alt: string };

const STEPS: Step[] = [
  {
    key: "find",
    screen: "find",
    title: "Find what’s on",
    body: "The Pulse is a live map of your city tonight, with the places that have something on lit up. Say you’re going, and bring a friend if you like.",
    alt: "The Pulse in Blend’n: a 3D map of central Bengaluru at night, two buildings lit up where something is on, and “2 live now · 4 on tonight” below.",
  },
  {
    key: "check-in",
    screen: "checkin",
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
    key: "wave",
    screen: "match",
    title: "Wave. Talk if they wave back.",
    body: "Wave at someone. If they wave back, you can talk one to one, still under your made-up names. You decide if and when to show who you are.",
    alt: "A wave back in Blend’n: you both waved. Both people are still anonymous and chatting about the night.",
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

const PHONE_STEPS = STEPS.map((s) => s.screen);
/** Whether an element is near the viewport (the map loads then, not before). */
function useNear(ref: React.RefObject<HTMLElement>) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "25% 0px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, near]);
  return near;
}

function useDesktop() {
  const [desktop, setDesktop] = useState<boolean | null>(null);
  useEffect(() => {
    const query = window.matchMedia(DESKTOP);
    const read = () => setDesktop(query.matches);
    read();
    query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);
  return desktop;
}

const HowItWorks = () => {
  const stepRefs = useRef<(HTMLElement | null)[]>([]);
  const trackRef = useRef<HTMLOListElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const active = useActiveStep(stepRefs, trackRef);
  const desktop = useDesktop();
  const near = useNear(sectionRef);
  const scrollRefs = [useRef<HTMLElement>(null), useRef<HTMLElement>(null), useRef<HTMLElement>(null), useRef<HTMLElement>(null)];
  const [replays, setReplays] = useState([0, 0, 0, 0]);
  const replay = (index: number) => setReplays((r) => r.map((n, i) => (i === index ? n + 1 : n)));

  const showStep = (index: number) => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    stepRefs.current[index]?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", inline: "center", block: "nearest" });
  };

  return (
    <section ref={sectionRef} id="how-it-works" className="relative py-12 sm:py-16 bg-background" aria-labelledby="how-it-works-title">
      <div className="section-container">
        <div className="pulse-chip mb-3 sm:mb-4 opacity-0 animate-on-scroll">
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-pulse-500 text-[#0D0C0C] mr-2">04</span>
          <span>How it works</span>
        </div>
        <h2 id="how-it-works-title" className="section-title opacity-0 animate-on-scroll">
          One night, four steps
        </h2>
        <p className="section-subtitle opacity-0 animate-on-scroll">
          From finding a plan to meeting someone there. Scroll to play it, or try it: the phone is an {LIVE_CAPTION.toLowerCase()}, with invented events and people.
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
                ref={(el) => {
                  stepRefs.current[index] = el;
                  (scrollRefs[index] as React.MutableRefObject<HTMLElement | null>).current = el;
                }}
                data-step={index}
                aria-current={index === active ? "step" : undefined}
                className="snap-center shrink-0 w-[78%] sm:w-[46%] lg:w-auto lg:min-h-[70vh] lg:flex lg:items-center"
              >
                <div className="w-full">
                  {desktop === false && near ? (
                    <div className="mb-5">
                      <Suspense fallback={<div className="w-full max-w-[220px] mx-auto aspect-[426/898] rounded-[2.4rem] bg-[#0D0C0C]" aria-hidden="true" />}>
                      <LiveSteps
                        mode="card"
                        className="w-full max-w-[220px] mx-auto"
                        steps={[step.screen]}
                        playing={index === active}
                        replay={replays[index]}
                        near={near && index === active}
                      />
                      </Suspense>
                      <button
                        type="button"
                        onClick={() => replay(index)}
                        className="mt-3 mx-auto flex items-center gap-1.5 min-h-[44px] px-4 rounded-full border border-gray-300 text-sm font-semibold text-gray-800"
                        aria-label={`Replay step ${index + 1}: ${step.title}`}
                      >
                        <RotateCcw className="w-4 h-4" aria-hidden="true" /> Replay
                      </button>
                    </div>
                  ) : (
                    <div className="mb-5 w-full max-w-[220px] mx-auto aspect-[426/898] lg:hidden" aria-hidden="true" />
                  )}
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
              {desktop === true && near ? (
                <Suspense fallback={<div className="w-[300px] xl:w-[320px] mx-auto aspect-[426/898] rounded-[2.4rem] bg-[#0D0C0C]" aria-hidden="true" />}>
                  <LiveSteps mode="sticky" className="w-[300px] xl:w-[320px] mx-auto" steps={PHONE_STEPS} targets={scrollRefs} active={active} near={near} />
                </Suspense>
              ) : (
                <div className="w-[300px] xl:w-[320px] mx-auto aspect-[426/898]" aria-hidden="true" />
              )}
              <p className="mt-3 text-center text-sm text-gray-700">{LIVE_CAPTION}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HowItWorks;
