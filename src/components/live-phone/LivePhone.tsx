/*
 * <LivePhone>: the app's screens, rebuilt in a CSS phone, driven by the page.
 *
 * Five steps, one screen each. `screen` is a position along them (0 … 4): the
 * screen at it shows, its neighbours cross-fade through. Each screen scrubs its
 * own timeline from its step's progress (0 → 1).
 */
import { motion, useMotionValueEvent, useTransform, type MotionValue } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'

import { CheckInScreen } from './CheckInScreen'
import { FindScreen } from './FindScreen'
import { MatchScreen } from './MatchScreen'
import { useCdnFonts } from './fonts'
import { PhoneFrame } from './parts'
import { PlusScreen } from './PlusScreen'
import { RoomScreen } from './RoomScreen'

export const STEPS = ['find', 'checkin', 'room', 'match', 'plus'] as const
export type StepId = (typeof STEPS)[number]

export type LivePhoneProps = {
  /** 0 → 1 across each step. */
  progress: Record<StepId, MotionValue<number>>
  /** Which screen shows: 0 … 4, fractional while two cross-fade. */
  screen: MotionValue<number>
  reduced: boolean
  /** The phone is near the viewport: the map may load. */
  near: boolean
  onRoomSend?: (held: boolean) => void
  /** Only these steps are drawn (a site may show fewer). */
  steps?: readonly StepId[]
  /** The screen alone, without this component's device (a site draws its own). */
  bare?: boolean
}

function Layer({ index, screen, front, children }: { index: number; screen: MotionValue<number>; front: number; children: React.ReactNode }) {
  const opacity = useTransform(screen, (s) => Math.max(0, 1 - Math.abs(s - index)))
  // Gone, it is not drawn: the map stops compositing and the controls leave the tab order.
  const visibility = useTransform(opacity, (o) => (o <= 0 ? 'hidden' : 'visible'))
  // `inert` by attribute: React 18 has no boolean `inert` prop, and the sites run 18.
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => void ref.current?.toggleAttribute('inert', front !== index), [front, index])
  return (
    <motion.div ref={ref} className="lp-layer" style={{ opacity, visibility }}>
      {children}
    </motion.div>
  )
}

export function LivePhone({ progress, screen, reduced, near, onRoomSend, steps = STEPS, bare = false }: LivePhoneProps) {
  useCdnFonts()
  const [front, setFront] = useState(() => Math.round(screen.get()))
  useMotionValueEvent(screen, 'change', (s) => setFront(Math.round(s)))
  return (
    <PhoneFrame bare={bare}>
      {steps.map((id, i) => {
        const p = { progress: progress[id], reduced }
        return (
          <Layer key={id} index={i} screen={screen} front={front}>
            {id === 'find' ? <FindScreen {...p} near={near} /> : null}
            {id === 'checkin' ? <CheckInScreen {...p} /> : null}
            {id === 'room' ? <RoomScreen {...p} onSend={onRoomSend} /> : null}
            {id === 'match' ? <MatchScreen {...p} /> : null}
            {id === 'plus' ? <PlusScreen {...p} /> : null}
          </Layer>
        )
      })}
    </PhoneFrame>
  )
}
