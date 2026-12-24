/*
 * Small pieces drawn the app's way: the face and the initial on their disc
 * (ds/Creature), the monogram (ds/DiscMark), the venue plate, and the CSS
 * device frame.
 */
import { memo, useId, type ReactNode } from 'react'

import { creatureFor, CREATURE_HUES, faceMarkup, GLOW_CORE, INITIAL_SCALE } from './app-source/creatures'
import { MONOGRAM_BOX, MONOGRAM_OPTICAL_ASPECT, MONOGRAM_OPTICAL_BOX, MONOGRAM_PATH } from './app-source/monogram'
import { GRADIENT, VENUE_PLATES } from './ds'

/** A hue's disc with its glow, and the app's own face markup clipped to it (ds/Creature's Face). */
function Face({ hue, size, body }: { hue: number; size: number; body: string }) {
  const id = useId()
  const { fill, edge } = CREATURE_HUES[hue]
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block', flex: 'none' }}>
      <defs>
        <radialGradient id={`${id}g`} cx={12} cy={15} r={13} gradientUnits="userSpaceOnUse">
          <stop offset={0} stopColor={edge} stopOpacity={GLOW_CORE} />
          <stop offset={1} stopColor={fill} stopOpacity={0} />
        </radialGradient>
        <clipPath id={`${id}c`}>
          <circle cx={12} cy={12} r={12} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <circle cx={12} cy={12} r={12} fill={fill} />
        <circle cx={12} cy={12} r={12} fill={`url(#${id}g)`} />
        <g dangerouslySetInnerHTML={{ __html: body }} />
      </g>
    </svg>
  )
}

/** A pseudonym's face, held still: the noun is the animal, the adjective its mood, the hash its hue (ds/Creature). */
export const Creature = memo(function Creature({ pseudonym, size = 32 }: { pseudonym: string; size?: number }) {
  const { species, mood, hue } = creatureFor(pseudonym)
  return <Face hue={hue} size={size} body={faceMarkup(species, mood, hue)} />
})

/** The Blend'n monogram in the brand gradient, laid out on its optical box (ds/DiscMark). */
export function DiscMark({ height, fill }: { height: number; fill?: string }) {
  const { x, y, width, height: h } = MONOGRAM_BOX
  const o = MONOGRAM_OPTICAL_BOX
  const { colors, locations } = GRADIENT.brand
  return (
    <svg width={height * MONOGRAM_OPTICAL_ASPECT} height={height} viewBox={`${o.x} ${o.y} ${o.width} ${o.height}`} aria-hidden="true">
      <defs>
        <linearGradient id="lp-mark" x1={x} y1={y} x2={x + width} y2={y + h} gradientUnits="userSpaceOnUse">
          {colors.map((c, i) => (
            <stop key={c} offset={locations[i]} stopColor={c} />
          ))}
        </linearGradient>
      </defs>
      <path d={MONOGRAM_PATH} fill={fill ?? 'url(#lp-mark)'} />
    </svg>
  )
}

/** A venue's plate (VENUE_PLATES): the two colours at 135°. An event's cover lies over it, as in the app, once it loads. */
export function plate(kind: keyof typeof VENUE_PLATES, cover?: string): string {
  const [a, b] = VENUE_PLATES[kind]
  return `${cover ? `url(${cover}) center / cover, ` : ''}linear-gradient(135deg, ${a}, ${b})`
}

/**
 * A named person with no photo (the Me tab, a revealed face): their initial on
 * the disc their name's hue gives (ds/Creature's Initial). Invented, never a
 * photograph of anybody.
 */
export function Initial({ name, size = 24, ring }: { name: string; size?: number; ring?: string }) {
  const { hue } = creatureFor(name)
  return (
    <span
      aria-hidden="true"
      className="lp-initial"
      style={{
        width: size,
        height: size,
        color: CREATURE_HUES[hue].glyph,
        fontSize: Math.round(size * INITIAL_SCALE),
        boxShadow: ring ? `0 0 0 1.5px ${ring}` : undefined,
      }}
    >
      <Face hue={hue} size={size} body="" />
      <span>{name[0]}</span>
    </span>
  )
}

/** The count badge (SIZE.badge, a 2 pt ring in the surface it sits on): white, ink numerals. */
export function Badge({ count }: { count: number }) {
  return (
    <span className="lp-badge" aria-hidden="true">
      {count}
    </span>
  )
}

/** The iOS status bar at 9:41: time, signal, Wi-Fi, a full battery. */
function StatusBar() {
  return (
    <div className="lp-status" aria-hidden="true">
      <span className="lp-status-time">9:41</span>
      <span className="lp-status-right">
        <svg width="19" height="12" viewBox="0 0 19 12" fill="#fff">
          <rect x="0" y="8" width="3.2" height="4" rx="0.8" />
          <rect x="5" y="5.5" width="3.2" height="6.5" rx="0.8" />
          <rect x="10" y="3" width="3.2" height="9" rx="0.8" />
          <rect x="15" y="0" width="3.2" height="12" rx="0.8" />
        </svg>
        <svg width="17" height="12" viewBox="0 0 17 12" fill="#fff">
          <path d="M8.5 2.4c2.4 0 4.6.9 6.3 2.5l1.2-1.2C14 1.7 11.4.7 8.5.7S3 1.7 1 3.7l1.2 1.2C3.9 3.3 6.1 2.4 8.5 2.4Zm0 3.4c1.5 0 2.8.5 3.9 1.4l1.2-1.2c-1.4-1.2-3.2-1.9-5.1-1.9s-3.7.7-5.1 1.9l1.2 1.2c1.1-.9 2.4-1.4 3.9-1.4Zm0 3.4c.6 0 1.1.2 1.5.5L8.5 11.2 7 9.7c.4-.3.9-.5 1.5-.5Z" />
        </svg>
        <svg width="27" height="13" viewBox="0 0 27 13">
          <rect x="0.5" y="0.5" width="23" height="12" rx="3.8" fill="none" stroke="#fff" strokeOpacity="0.35" />
          <rect x="2" y="2" width="20" height="9" rx="2.5" fill="#fff" />
          <path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2Z" fill="#fff" fillOpacity="0.4" />
        </svg>
      </span>
    </div>
  )
}

/** A CSS device: 402 × 874 pt screen (iPhone 17 Pro, the captures' size), Dynamic Island, a clean status bar. */
export function PhoneFrame({ children, bare = false }: { children: ReactNode; bare?: boolean }) {
  // `bare`: the screen alone, for a site that draws its own device around it.
  return (
    <div className={bare ? 'lp-root lp-bare' : 'lp-root lp-device'}>
      <div className="lp-screen">
        {children}
        <StatusBar />
        <div className="lp-island" aria-hidden="true" />
        <div className="lp-home-indicator" aria-hidden="true" />
      </div>
    </div>
  )
}
