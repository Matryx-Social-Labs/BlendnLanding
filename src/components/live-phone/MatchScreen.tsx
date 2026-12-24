/*
 * Step 4, "Wave. Talk if they wave back.": the Room's "Everyone here" grid (a heart
 * lands on one face), then "You both waved" (ds/MomentMatch, motion #11: the faces slide in from
 * ±120 pt on `pop` and meet, three hearts arc across, their face bumps to 1.08
 * and settles on `snap`), then the DM with the reveal bar (ds/RevealBar) and the
 * opener (lib/matchOpener), then both shown: the bar goes, the faces become
 * people (invented initials), "You see each other".
 *
 * Scroll-scrubbed; every move is one of the app's springs read as a curve
 * (`springCurve`), so it keeps the app's feel and reverses with the scroll.
 */
import { motion, useMotionValueEvent, useTransform, type MotionValue } from 'framer-motion'
import { ArrowLeftRight, ChevronDown, ChevronLeft, EllipsisVertical, Eye, EyeOff, Heart, Send, SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'

import { MATCH, OPENER_TITLE, openerBody } from './app-source/copy'
import { COLOR, font, GRADIENT, ICON, span, springCurve } from './ds'
import { Creature, Initial } from './parts'

const pop = springCurve('pop')
const snap = springCurve('snap')
const settle = springCurve('settle')

/** Invented people: a pseudonym each (the app's words), and the name they reveal; of yours only the initial shows. */
const YOU = { pseudonym: 'Golden Lynx', name: 'A' }
const THEM = { pseudonym: 'Velvet Heron', name: 'Mira' }
/** As many of the room as the screen holds; every name is two of the app's own words (app-source/anonymousNames.ts). */
const ROOM = ['Cosmic Panda', 'Velvet Heron', 'Amber Fox', 'Silent Otter', 'Lunar Owl', 'Swift Koala', 'Vivid Wolf', 'Solar Bear', 'Witty Lark', 'Bold Tiger', 'Ivory Dove', 'Wild Finch']
const REASONS = ['Here 40 min', 'Both into jazz', 'Both into vinyl', 'Here 1 hr', 'Both into comedy', 'Here 20 min', 'Both into vinyl', 'Here 35 min', 'Both into jazz', 'Here 10 min', 'Both into vinyl', 'Here 25 min']
const LIKED = 1

/** The beats, as parts of the step. */
const LIKE: [number, number] = [0.08, 0.18]
const MOMENT: [number, number] = [0.24, 0.5]
const DM: [number, number] = [0.54, 0.58]
const REVEAL: [number, number] = [0.74, 0.86]
const FACE_FROM = 120
const HEARTS = [
  { lift: 72, size: ICON.control, at: 0.26 },
  { lift: 104, size: ICON.nav, at: 0.35 },
  { lift: 56, size: ICON.inline, at: 0.44 },
]

const fillCss = `linear-gradient(${GRADIENT.fill.angle}deg, ${GRADIENT.fill.colors.join(', ')})`

/** One beat of the step, 0 → 1, through a spring's curve if given. */
function usePart(progress: MotionValue<number>, reduced: boolean, range: [number, number], curve?: (t: number) => number) {
  return useTransform(progress, (p) => {
    const t = reduced ? 1 : span(p, ...range)
    return curve ? curve(t) : t
  })
}

export function MatchScreen({ progress, reduced }: { progress: MotionValue<number>; reduced: boolean }) {
  // Within the moment: time 0–1 of #11's first 1.2 s.
  const m = useTransform(progress, (p) => (reduced ? 1 : span(p, ...MOMENT)))
  const liked = usePart(progress, reduced, LIKE, pop.at)
  const scrim = useTransform(progress, (p) => (reduced ? 0 : span(p, MOMENT[0], MOMENT[0] + 0.04) * (1 - span(p, DM[0], DM[1]))))
  const faces = useTransform(m, (t) => pop.at(span(t, 0, 0.45)))
  const youX = useTransform(faces, (f) => -FACE_FROM * (1 - f))
  const themX = useTransform(faces, (f) => FACE_FROM * (1 - f))
  const bump = useTransform(m, (t) => (t < 0.83 ? 1 : t < 0.92 ? 1 + 0.08 * span(t, 0.83, 0.92) : 1.08 - 0.08 * snap.at(span(t, 0.92, 1))))
  const text = useTransform(m, (t) => span(t, 0.35, 0.53))
  const dm = usePart(progress, reduced, DM)
  const revealed = usePart(progress, reduced, REVEAL, settle.at)
  const barGone = useTransform(revealed, (r) => 1 - r)
  // From where the step stands, not only once it moves: the name and the face change together.
  const [shown, setShown] = useState(() => revealed.get() > 0.5)
  useMotionValueEvent(revealed, 'change', (r) => setShown(r > 0.5))

  return (
    <div className="lp-match" aria-hidden="true">
      {/* The Room: Everyone here. */}
      <div className="lp-roomgrid">
        <div className="lp-roomgrid-bar">
          <span className="lp-glass lp-circle">
            <ChevronDown size={ICON.nav} strokeWidth={ICON.stroke} color={COLOR.textPrimary} />
          </span>
          <span className="lp-roomgrid-actions">
            <span className="lp-glass lp-capsule" style={font('button', COLOR.textPrimary)}>
              Check out
            </span>
            <span className="lp-glass lp-circle">
              <SlidersHorizontal size={ICON.control} strokeWidth={ICON.stroke} color={COLOR.textPrimary} />
            </span>
          </span>
        </div>
        <p className="lp-roomgrid-title" style={font('heading', COLOR.textPrimary)}>
          Everyone here <span style={{ color: COLOR.textSecondary }}>· 14</span>
        </p>
        <div className="lp-faces">
          {ROOM.map((name, i) => (
            <span key={name} className="lp-face">
              <span className="lp-face-disc">
                <Creature pseudonym={name} size={64} />
                {i === LIKED ? (
                  <motion.span className="lp-face-like" style={{ scale: liked, opacity: liked }}>
                    <Heart size={ICON.inline} strokeWidth={ICON.strokeActive} fill={COLOR.brandRose} color={COLOR.brandRose} />
                  </motion.span>
                ) : null}
              </span>
              <span className="lp-ellipsis" style={font('bodyStrong', COLOR.textPrimary)}>
                {name}
              </span>
              <span className="lp-ellipsis" style={font('caption', COLOR.textSecondary)}>
                {REASONS[i]}
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* You both waved. */}
      <motion.div className="lp-moment" style={{ opacity: scrim }}>
        <div className="lp-moment-faces">
          <motion.span style={{ x: youX }}>
            <Creature pseudonym={YOU.pseudonym} size={112} />
          </motion.span>
          <motion.span style={{ x: themX, scale: bump }}>
            <Creature pseudonym={THEM.pseudonym} size={112} />
          </motion.span>
          {HEARTS.map((h, i) => (
            <Hearted key={i} m={m} {...h} />
          ))}
        </div>
        <motion.div className="lp-moment-text" style={{ opacity: text }}>
          <p style={font('moment', COLOR.textPrimary)}>{MATCH.mutual}</p>
          <p style={font('body', COLOR.textSecondary)}>Both into jazz</p>
          <span className="lp-lit" style={{ ...font('button', COLOR.textOnGradient), background: fillCss }}>
            Say hi
          </span>
        </motion.div>
      </motion.div>

      {/* The DM. */}
      <motion.div className="lp-dm" style={{ opacity: dm }}>
        <div className="lp-glass lp-dm-bar">
          <ChevronLeft size={ICON.nav} strokeWidth={ICON.stroke} color={COLOR.textPrimary} />
          <span className="lp-swap">
            <motion.span style={{ opacity: barGone }}>
              <Creature pseudonym={THEM.pseudonym} size={36} />
            </motion.span>
            <motion.span style={{ opacity: revealed }}>
              <Initial name={THEM.name} size={36} />
            </motion.span>
          </span>
          <span className="lp-dm-who">
            <span style={font('bodyStrong', COLOR.textPrimary)}>{shown ? THEM.name : THEM.pseudonym}</span>
            <span className="lp-dm-line" style={font('caption', COLOR.textSecondary)}>
              {shown ? <Eye size={ICON.inline} strokeWidth={ICON.stroke} /> : <EyeOff size={ICON.inline} strokeWidth={ICON.stroke} />}
              {shown ? MATCH.seen : MATCH.anon}
            </span>
          </span>
          <EllipsisVertical size={ICON.nav} strokeWidth={ICON.stroke} color={COLOR.textPrimary} />
        </div>

        <motion.div className="lp-reveal" style={{ opacity: barGone, scale: useTransform(barGone, [0, 1], [0.96, 1]) }}>
          <div className="lp-reveal-sides">
            <span className="lp-reveal-side">
              <Creature pseudonym={YOU.pseudonym} size={32} />
              <span>
                <span style={font('caption', COLOR.textPrimary)}>You · {YOU.pseudonym}</span>
                <span className="lp-dm-line" style={font('caption', COLOR.textSecondary)}>
                  <EyeOff size={ICON.inline} strokeWidth={ICON.stroke} /> anonymous
                </span>
              </span>
            </span>
            <ArrowLeftRight size={ICON.control} strokeWidth={ICON.stroke} color={COLOR.textSecondary} />
            <span className="lp-reveal-side">
              <Creature pseudonym={THEM.pseudonym} size={32} />
              <span>
                <span style={font('caption', COLOR.textPrimary)}>{THEM.pseudonym}</span>
                <span className="lp-dm-line" style={font('caption', COLOR.textSecondary)}>
                  <EyeOff size={ICON.inline} strokeWidth={ICON.stroke} /> anonymous
                </span>
              </span>
            </span>
          </div>
          <span className="lp-reveal-show" style={font('button', COLOR.textPrimary)}>
            <Eye size={ICON.control} strokeWidth={ICON.stroke} /> {MATCH.show}
          </span>
          <span className="lp-reveal-ask" style={font('button', COLOR.textPrimary)}>
            {MATCH.ask}
          </span>
        </motion.div>

        <motion.div className="lp-opener" style={{ y: useTransform(revealed, (r) => -168 * r) }}>
          <span className="lp-opener-faces">
            {shown ? (
              <>
                <Initial name={YOU.name} size={40} ring={COLOR.surface} />
                <Initial name={THEM.name} size={40} ring={COLOR.surface} />
              </>
            ) : (
              <>
                <Creature pseudonym={YOU.pseudonym} size={40} />
                <Creature pseudonym={THEM.pseudonym} size={40} />
              </>
            )}
          </span>
          <span style={font('heading', COLOR.textPrimary)}>{OPENER_TITLE}</span>
          <span style={font('meta', COLOR.textSecondary)}>{openerBody(shown ? THEM.name : THEM.pseudonym)}</span>
        </motion.div>

        <div className="lp-glass lp-composer lp-composer-static">
          <span style={font('body', COLOR.textPlaceholder)}>Message {shown ? THEM.name : THEM.pseudonym}</span>
          <span className="lp-send">
            <Send size={ICON.control} strokeWidth={ICON.stroke} />
          </span>
        </div>
      </motion.div>
    </div>
  )
}

/** One heart thrown from your face to theirs over 560 ms of #11, on an arc `lift` pt high. */
function Hearted({ m, lift, size, at }: { m: MotionValue<number>; lift: number; size: number; at: number }) {
  const t = useTransform(m, (x) => span(x, at, at + 0.47))
  const x = useTransform(t, (u) => -56 + 112 * u)
  const y = useTransform(t, (u) => -lift * 4 * u * (1 - u))
  const opacity = useTransform(t, (u) => (u <= 0 || u >= 1 ? 0 : 1))
  return (
    <motion.span className="lp-heart" style={{ x, y, opacity }}>
      <Heart size={size} strokeWidth={ICON.stroke} color={COLOR.textPrimary} />
    </motion.span>
  )
}
