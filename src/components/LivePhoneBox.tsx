import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MotionValue } from "framer-motion";
import "@/components/live-phone/app-source/tokens.css";
import "@/components/live-phone/live-phone.css";
import { LivePhone, type StepId } from "@/components/live-phone/LivePhone";
import { cn } from "@/lib/utils";

/** The live phone's device, bezel included, in CSS pixels at scale 1 (402 × 874 pt screen, 12 px bezel). */
const DEVICE = { width: 426, height: 898 };

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

type Props = {
  steps: readonly StepId[];
  progress: Record<StepId, MotionValue<number>>;
  screen: MotionValue<number>;
  reduced: boolean;
  /** The box is near the viewport: the map may load. */
  near: boolean;
  className?: string;
};

/**
 * <LivePhone> drawn at the width its box is given. The box keeps the device's
 * aspect ratio from the first paint (server-rendered as an empty dark box), so
 * nothing shifts when the phone mounts on the client.
 */
const LivePhoneBox = ({ steps, progress, screen, reduced, near, className }: Props) => {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useIsoLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / DEVICE.width);
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className={cn("relative", className)} style={{ aspectRatio: `${DEVICE.width} / ${DEVICE.height}` }}>
      {scale > 0 ? (
        <div className="absolute left-0 top-0 origin-top-left" style={{ width: DEVICE.width, transform: `scale(${scale})` }}>
          <LivePhone steps={steps} progress={progress} screen={screen} reduced={reduced} near={near} />
        </div>
      ) : (
        <div className="absolute inset-0 rounded-[2.4rem] bg-[#0D0C0C]" aria-hidden="true" />
      )}
    </div>
  );
};

export default LivePhoneBox;
