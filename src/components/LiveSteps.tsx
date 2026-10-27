import React, { useEffect } from "react";
import { animate, useMotionValue, useReducedMotion, useScroll, type MotionValue } from "framer-motion";
import LivePhoneBox from "@/components/LivePhoneBox";
import type { StepId } from "@/components/live-phone/LivePhone";

/** On a phone, a card's step plays over this long when it snaps into view. */
const PLAY_S = 3.2;
/** The app's settle spring (lib/design/tokens SPRING.settle). */
const SETTLE = { type: "spring" as const, stiffness: 224, damping: 29.9, mass: 1 };

/** One step's scroll progress, fed into its screen: 0 as its text comes up the screen, 1 as it leaves the middle. */
const ScrollFeed = ({ target, into }: { target: React.RefObject<HTMLElement>; into: MotionValue<number> }) => {
  const { scrollYProgress } = useScroll({ target, offset: ["start 0.85", "end 0.5"] });
  useEffect(() => {
    into.set(scrollYProgress.get());
    return scrollYProgress.on("change", (v) => into.set(v));
  }, [scrollYProgress, into]);
  return null;
};

type Props = {
  steps: readonly StepId[];
  near: boolean;
  className?: string;
} & (
  | { mode: "sticky"; targets: React.RefObject<HTMLElement>[]; active: number }
  | { mode: "card"; playing: boolean; replay: number }
);

/**
 * The live phone, driven the way "How it works" needs it. Lazy, with all its
 * motion code, so the page's first load carries none of it.
 * - `sticky` (wide): every step's scroll scrubs its screen; the phone moves to the step in view.
 * - `card` (narrow): one step; it plays when its card is the one in view, and again on Replay.
 */
const LiveSteps = (props: Props) => {
  const reduced = !!useReducedMotion();
  const progress = {
    find: useMotionValue(0),
    checkin: useMotionValue(0),
    room: useMotionValue(0),
    match: useMotionValue(0),
    plus: useMotionValue(0),
  };
  const screen = useMotionValue(0);
  const active = props.mode === "sticky" ? props.active : 0;
  const playing = props.mode === "card" && props.playing;
  const replay = props.mode === "card" ? props.replay : 0;

  useEffect(() => {
    if (props.mode !== "sticky") return;
    const controls = animate(screen, active, reduced ? { duration: 0 } : SETTLE);
    return () => controls.stop();
  }, [props.mode, active, reduced, screen]);

  useEffect(() => {
    if (props.mode !== "card") return;
    const value = progress[props.steps[0]];
    // A card that is not the one in view shows its step's end, so a half-seen neighbour never looks unfinished.
    if (!playing) {
      value.set(1);
      return;
    }
    value.set(reduced ? 1 : 0);
    if (reduced) return;
    const controls = animate(value, 1, { duration: PLAY_S, ease: "linear" });
    return () => controls.stop();
  }, [playing, replay, reduced]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {props.mode === "sticky" ? props.steps.map((id, i) => <ScrollFeed key={id} target={props.targets[i]} into={progress[id]} />) : null}
      <LivePhoneBox className={props.className} steps={props.steps} progress={progress} screen={screen} reduced={reduced} near={props.near} />
    </>
  );
};

export default LiveSteps;
