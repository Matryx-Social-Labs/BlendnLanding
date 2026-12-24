/*
 * Step 2, "Check in at the door": Tonight. The event card, the docked pass
 * (ds/VenuePass) with its hold (ds/HoldToConfirm: 900 ms, the gradient filling
 * from the left, the label drawn twice so it turns white at the fill's edge),
 * then the pour (ds/MomentPour, motion #9): the brand fill floods up through
 * the pass on `settle` and "You're in." fades in at its foot.
 *
 * The app draws no tick here: the pour is its "you're in", so the pour is what
 * this shows. Scroll scrubs it; the pill is also a real button: hold it for
 * 900 ms, or press it with a keyboard or a screen reader, to check in.
 */
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform, type MotionValue } from 'framer-motion'
import { ChevronDown, ChevronRight, Fingerprint } from 'lucide-react'
import { useRef, useState } from 'react'

import { PASS } from './app-source/copy'
import { JAZZ_COVER } from './demoData'
import { COLOR, DURATION, font, GRADIENT, ICON, span, springCurve } from './ds'
import { plate } from './parts'

const HOLD_SPAN: [number, number] = [0.16, 0.56]
const POUR_SPAN: [number, number] = [0.6, 0.86]
/** MomentPour: "You're in." fades in 200 ms into the pour. */
const YOURE_IN_AT = 200
const settle = springCurve('settle')
const fillCss = `linear-gradient(${GRADIENT.fill.angle}deg, ${GRADIENT.fill.colors.join(', ')})`
const EVENT = { title: 'Terrace Sessions: Live Jazz', where: 'at Lantern Yard', going: 48, inside: 37 }

export function CheckInScreen({ progress, reduced }: { progress: MotionValue<number>; reduced: boolean }) {
  // A hold by hand, and its outcome: they win over the scroll once used.
  const hand = useMotionValue(0)
  // 0: the scroll drives it; 1: a hold by hand; 2: checked in by hand. A motion value, so the transforms read it live.
  const mode = useMotionValue(0)
  const holdAnim = useRef<ReturnType<typeof animate> | null>(null)
  const pourHand = useMotionValue(0)

  const fill = useTransform<number, number>([progress, hand, mode], ([p, h, m]) => (m > 0 ? h : reduced ? 1 : span(p, ...HOLD_SPAN)))
  const pourT = useTransform<number, number>([progress, pourHand, mode], ([p, h, m]) => (m === 2 ? h : reduced ? 1 : span(p, ...POUR_SPAN)))
  const pour = useTransform(pourT, (t) => (reduced ? (t > 0 ? 1 : 0) : settle.at(t)))
  const youreIn = useTransform(pourT, (t) => span(t * settle.ms, YOURE_IN_AT, YOURE_IN_AT + DURATION.base))
  const fillClip = useTransform(fill, (f) => `inset(0 ${(1 - f) * 100}% 0 0 round 28px)`)
  const cardIn = useTransform(progress, (p) => (reduced ? 1 : span(p, 0, 0.12)))
  const cardY = useTransform(cardIn, (t) => (1 - t) * 24)
  const [confirmed, setConfirmed] = useState(false)
  useMotionValueEvent(pourT, 'change', (t) => setConfirmed(t > 0.05))

  const confirm = () => {
    holdAnim.current?.stop()
    hand.set(1)
    pourHand.set(0)
    mode.set(2)
    animate(pourHand, 1, reduced ? { duration: 0.2 } : { duration: settle.ms / 1000, ease: 'linear' })
  }
  const startHold = () => {
    if (mode.get() === 2) return
    mode.set(1)
    holdAnim.current = animate(hand, 1, { duration: (DURATION.hold * (1 - hand.get())) / 1000, ease: 'linear', onComplete: confirm })
  }
  const release = () => {
    if (mode.get() !== 1) return
    holdAnim.current?.stop()
    // Let go early: it rewinds on `settle`, silently.
    animate(hand, 0, { type: 'spring', stiffness: 224, damping: 29.9 })
  }

  return (
    <div className="lp-tonight">
      <div className="lp-tonight-glow" aria-hidden="true" />
      <div aria-hidden="true">
        <span className="lp-glass lp-circle lp-tonight-back">
          <ChevronDown size={ICON.nav} strokeWidth={ICON.stroke} color={COLOR.textPrimary} />
        </span>
        <div className="lp-tonight-head">
          <span style={font('display', COLOR.textPrimary)}>Tonight</span>
          <span className="lp-seeall" style={font('button', COLOR.textSecondary)}>
            See all <ChevronRight size={ICON.inline} strokeWidth={ICON.stroke} />
          </span>
        </div>
        <p className="lp-tonight-line" style={font('meta', COLOR.textSecondary)}>
          {PASS.tonightLine}
        </p>
        <motion.div className="lp-eventstack" style={{ opacity: cardIn, y: cardY }}>
          <span className="lp-eventcard lp-eventcard-back" />
          <span className="lp-eventcard" style={{ background: plate('liveMusic', JAZZ_COVER) }}>
            <span className="lp-eventcard-chips">
              <span className="lp-chip-pill" style={font('meta', COLOR.textPrimary)}>
                <i className="lp-live-dot" /> Live
              </span>
              <span className="lp-chip-pill" style={font('meta', COLOR.textPrimary)}>
                {EVENT.going} going
              </span>
            </span>
            <span className="lp-eventcard-text">
              <span style={font('title', COLOR.textPrimary)}>{EVENT.title}</span>
              <span style={font('meta', COLOR.textSecondary)}>{EVENT.where}</span>
            </span>
          </span>
          <span className="lp-pager">
            <i className="is-on" />
            <i />
            <i />
            <i />
          </span>
        </motion.div>
      </div>

      <div className="lp-pass">
        <div className="lp-pass-head" aria-hidden="true">
          <span className="lp-pass-thumb" style={{ background: plate('liveMusic', JAZZ_COVER) }} />
          <span className="lp-pass-text">
            <span style={font('label', COLOR.textSecondary)}>{PASS.here}</span>
            <span className="lp-ellipsis" style={font('title', COLOR.textPrimary)}>
              {EVENT.title}
            </span>
            <span style={font('meta', COLOR.textSecondary)}>
              <b className="lp-mono">{EVENT.inside}</b> inside now
            </span>
          </span>
        </div>
        <button
          type="button"
          className="lp-hold"
          aria-label="Check in"
          aria-describedby="lp-pass-note"
          aria-pressed={confirmed}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            startHold()
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              confirm()
            }
          }}
        >
          <span className="lp-hold-label" style={font('button', COLOR.textSecondary)}>
            <Fingerprint size={ICON.control} strokeWidth={ICON.stroke} aria-hidden="true" />
            {confirmed ? PASS.youreIn : PASS.holdLabel}
          </span>
          <motion.span className="lp-hold-fill" style={{ clipPath: fillClip, background: fillCss }} aria-hidden="true">
            <span className="lp-hold-label" style={font('button', COLOR.textOnGradient)}>
              <Fingerprint size={ICON.control} strokeWidth={ICON.stroke} />
              {confirmed ? PASS.youreIn : PASS.holdLabel}
            </span>
          </motion.span>
        </button>
        <p id="lp-pass-note" className="lp-pass-note" style={font('caption', COLOR.textSecondary)}>
          {PASS.note}
        </p>
        <motion.div className="lp-pour" aria-hidden="true" style={{ scaleY: pour, background: fillCss }} />
        <motion.p className="lp-pour-text" aria-hidden="true" style={{ ...font('moment', COLOR.textOnGradient), opacity: youreIn }}>
          {PASS.youreIn}.
        </motion.p>
      </div>
    </div>
  )
}
