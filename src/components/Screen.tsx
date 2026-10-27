import React from "react";
import { cn } from "@/lib/utils";

/**
 * Real screens from the iOS test build, in public/screens/ at 360 and 600 wide, AVIF and WebP.
 * The phone screens are cropped below the status bar (no clock, no "Settings" breadcrumb);
 * the room's event photo is blurred, so no real person's face is shown.
 */
const HEIGHT_AT_600 = {
  // The Pulse, cropped above the tab bar too; the drawer's peek band carries on to the bottom.
  map: 1230,
  "blend-in": 1230,
  room: 1230,
  match: 1230,
  "held-back": 289,
} as const;

export type ScreenName = keyof typeof HEIGHT_AT_600;

type ScreenProps = {
  name: ScreenName;
  alt: string;
  /** How wide the image is drawn, for the browser to pick 360w or 600w. */
  sizes: string;
  /** Above the fold: fetch now and first. Everything else waits until it is near. */
  eager?: boolean;
  className?: string;
};

const srcSet = (name: ScreenName, format: "avif" | "webp") =>
  `/screens/${name}-360.${format} 360w, /screens/${name}-600.${format} 600w`;

export const Screen = ({ name, alt, sizes, eager = false, className }: ScreenProps) => (
  <picture>
    <source type="image/avif" srcSet={srcSet(name, "avif")} sizes={sizes} />
    <source type="image/webp" srcSet={srcSet(name, "webp")} sizes={sizes} />
    <img
      src={`/screens/${name}-600.webp`}
      alt={alt}
      // Width and height reserve the space before the image arrives, so nothing shifts.
      width={600}
      height={HEIGHT_AT_600[name]}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      // React 18 has no fetchPriority prop; a lowercase attribute passes straight through.
      {...(eager ? { fetchpriority: "high" } : {})}
      className={cn("block w-full h-auto", className)}
    />
  </picture>
);

/** A phone in the site's own colours: ink body, the card radius, the elegant shadow. */
export const PhoneFrame = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn("rounded-[2.25rem] bg-[#0D0C0C] p-2 shadow-elegant ring-1 ring-black/5", className)}>
    <div className="relative overflow-hidden rounded-[1.75rem]">{children}</div>
  </div>
);

export const REAL_SCREENS_CAPTION = "Real screens from the test build";
