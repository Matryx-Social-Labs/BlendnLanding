import React, { lazy, Suspense, useEffect, useRef, useState } from "react";

const HeldBack = lazy(() => import("@/components/HeldBackCard"));

/** The card's height, fixed so the page never moves when it arrives (it loads on the client, near the viewport). */
const HEIGHT = 196;

/** The Safety picture: what a sender sees when a message is held back, drawn live. */
const HeldBackSlot = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "50% 0px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="overflow-hidden rounded-[1.75rem] bg-[#0D0C0C]" style={{ height: HEIGHT }}>
      {near ? (
        <Suspense fallback={null}>
          <HeldBack />
        </Suspense>
      ) : null}
    </div>
  );
};

export default HeldBackSlot;
