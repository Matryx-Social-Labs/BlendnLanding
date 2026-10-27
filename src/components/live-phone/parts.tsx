/*
 * Small pieces drawn the app's way: the creature disc (ds/Creature), the
 * monogram (ds/DiscMark), the venue plate, and the CSS device frame.
 */
import { memo, type ReactNode } from 'react'

import { creatureFor, CREATURE_GLYPHS, CREATURE_MASS_DX, CREATURE_PALETTES, SECOND_HALF } from './app-source/creatures'
import { MONOGRAM_BOX, MONOGRAM_OPTICAL_ASPECT, MONOGRAM_OPTICAL_BOX, MONOGRAM_PATH } from './app-source/monogram'
import { GRADIENT, ICON, VENUE_PLATES } from './ds'
import { PALETTE_GLYPH } from './app-source/tokens'

/** A pseudonym's disc: two colours split at 135°, the creature in white at half the disc (ds/Creature). */
export const Creature = memo(function Creature({ pseudonym, size = 32 }: { pseudonym: string; size?: number }) {
  const { glyph, palette } = creatureFor(pseudonym)
  const [a, b] = CREATURE_PALETTES[palette]
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ display: 'block', flex: 'none' }}>
      <circle cx={24} cy={24} r={24} fill={a} />
      <path d={SECOND_HALF} fill={b} transform="rotate(-45 24 24)" />
      <path
        d={CREATURE_GLYPHS[glyph]}
        transform={`translate(${12 + CREATURE_MASS_DX[glyph]} 12)`}
        fill="none"
        stroke={PALETTE_GLYPH.creature}
        strokeWidth={ICON.stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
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

/** A venue's plate (VENUE_PLATES): the two colours at 135°, where the app would show a photo we may not use. */
export function plate(kind: keyof typeof VENUE_PLATES): string {
  const [a, b] = VENUE_PLATES[kind]
  return `linear-gradient(135deg, ${a}, ${b})`
}

/**
 * A person's own avatar where the design draws a photo (the Me tab, a revealed
 * face). Invented: a monogram on two of the app's creature palette colours,
 * never a photograph of anybody.
 */
export function Monogram({ initial, palette = 0, size = 24, ring }: { initial: string; palette?: number; size?: number; ring?: string }) {
  const [a, b] = CREATURE_PALETTES[((palette % 8) + 8) % 8]
  return (
    <span
      aria-hidden="true"
      className="lp-monogram"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${a} 50%, ${b} 50%)`,
        fontSize: Math.round(size * 0.46),
        boxShadow: ring ? `0 0 0 1.5px ${ring}` : undefined,
      }}
    >
      {initial}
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
