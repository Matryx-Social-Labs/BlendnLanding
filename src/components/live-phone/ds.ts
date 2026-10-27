/*
 * The app's tokens, as CSS. Every number here is read from `app-source/`
 * (synced from the client); nothing is a hand-copied value.
 */
import type { CSSProperties } from 'react'

import { motionTokens } from './app-source/motion'
import { COLOR, EASING, SPRING, TYPE } from './app-source/tokens'

export { COLOR, EASING, SPRING }
export { GRADIENT, ICON, MATERIAL, RADIUS, SIZE, SPACE, STAGGER, VENUE_PLATES, DURATION, RISE } from './app-source/tokens'
export { motionTokens }

type Role = keyof typeof TYPE

/** The app registers one font per weight ("Satoshi_700Bold"); the web loads one family with weights. */
const FAMILY: Record<string, [string, number]> = {
  Satoshi_400Regular: ['Satoshi', 400],
  Satoshi_500Medium: ['Satoshi', 500],
  Satoshi_700Bold: ['Satoshi', 700],
  Satoshi_900Black: ['Satoshi', 900],
  GeistMono_500Medium: ['"Geist Mono"', 500],
  GeistMono_700Bold: ['"Geist Mono"', 700],
}

const FALLBACK = { Satoshi: 'system-ui, -apple-system, sans-serif', '"Geist Mono"': 'ui-monospace, Menlo, monospace' } as const

/** A type role as CSS: family, weight, size, line height, tracking (and case for `label`). */
export function font(role: Role, color?: string): CSSProperties {
  const t = TYPE[role] as (typeof TYPE)[Role] & { textTransform?: 'uppercase' }
  const [family, weight] = FAMILY[t.fontFamily]
  return {
    fontFamily: `${family}, ${FALLBACK[family as keyof typeof FALLBACK]}`,
    fontWeight: weight,
    fontSize: t.fontSize,
    lineHeight: `${t.lineHeight}px`,
    letterSpacing: t.letterSpacing,
    ...(t.textTransform ? { textTransform: t.textTransform } : null),
    ...(color ? { color } : null),
  }
}

/** The mono face for times and numbers (chatShared `timeFont`: Geist Mono 500 12/16, tabular, tertiary). */
export const timeFont: CSSProperties = { ...font('caption'), fontFamily: `"Geist Mono", ${FALLBACK['"Geist Mono"']}`, fontWeight: 500, fontVariantNumeric: 'tabular-nums', color: COLOR.textTertiary }

/** A cubic-bezier from the app's easing table, as CSS and as a JS function. */
export const cssEase = (name: keyof typeof EASING) => `cubic-bezier(${EASING[name].join(',')})`

export function bezier(name: keyof typeof EASING): (t: number) => number {
  const [x1, y1, x2, y2] = EASING[name]
  // Newton on x(s) = t, then y(s): exact enough for a frame.
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const x = (s: number) => ((ax * s + bx) * s + cx) * s
  const dx = (s: number) => (3 * ax * s + 2 * bx) * s + cx
  return (t: number) => {
    if (t <= 0) return 0
    if (t >= 1) return 1
    let s = t
    for (let i = 0; i < 6; i++) {
      const d = dx(s)
      if (Math.abs(d) < 1e-6) break
      s -= (x(s) - t) / d
    }
    return ((ay * s + by) * s + cy) * s
  }
}

/** A framer-motion spring from the app's table (mass 1). */
export const spring = (name: keyof typeof SPRING) => ({ type: 'spring' as const, stiffness: SPRING[name].stiffness, damping: SPRING[name].damping, mass: SPRING[name].mass })

/** `t` of the way through [a, b], clamped. */
export const span = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)))

/** `lib/theme.ts` `tint`: a hex colour at an alpha. */
export function tint(hex: string, alpha: number): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `rgba(${r},${g},${b},${alpha})`
}

/**
 * One of the app's seven springs as a curve over its own settling time, for a
 * scroll scrub: `at(t)` is where a spring released at 0 towards 1 is `t` of the
 * way through its settle (overshoot included), so a scrubbed move keeps the
 * app's feel and reverses with the scroll.
 */
export function springCurve(name: keyof typeof SPRING): { at: (t: number) => number; ms: number } {
  const { stiffness: k, damping: c, mass: m } = SPRING[name]
  const samples: number[] = []
  let x = 0
  let v = 0
  const dt = 1 / 1000
  for (let i = 0; i < 4000; i++) {
    samples.push(x)
    v += ((-k * (x - 1) - c * v) / m) * dt
    x += v * dt
    if (i > 50 && Math.abs(x - 1) < 0.001 && Math.abs(v) < 0.01) break
  }
  samples.push(1)
  const ms = samples.length
  return { ms, at: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : samples[Math.round(t * (ms - 1))]) }
}
