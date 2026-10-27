/*
 * Step 5, Blend'n+: the page's head, what you get, and the never-for-sale
 * card (ds/NeverForSalePanel). No plans, no prices: the page tells what is
 * never sold, not what is. The rows fade in on the step, staggered (STAGGER).
 */
import { motion, useTransform, type MotionValue } from 'framer-motion'
import { ChevronLeft, History, Radio } from 'lucide-react'

import { NEVER_FOR_SALE, NEVER_TITLE, PLUS_FEATURES, PLUS_TAGLINE } from './app-source/copy'
import { bezier, COLOR, font, GRADIENT, ICON, RISE, span } from './ds'
import { DiscMark } from './parts'

const ICONS = { radio: Radio, history: History } as const
const entrance = bezier('entrance')
const fillCss = `linear-gradient(${GRADIENT.fill.angle}deg, ${GRADIENT.fill.colors.join(', ')})`

function Row({ progress, i, reduced, children, className }: { progress: MotionValue<number>; i: number; reduced: boolean; children: React.ReactNode; className?: string }) {
  const t = useTransform(progress, (p) => (reduced ? 1 : entrance(span(p, 0.08 + i * 0.05, 0.28 + i * 0.05))))
  const y = useTransform(t, (v) => (1 - v) * RISE.list)
  return (
    <motion.div className={className} style={{ opacity: t, y }}>
      {children}
    </motion.div>
  )
}

export function PlusScreen({ progress, reduced }: { progress: MotionValue<number>; reduced: boolean }) {
  return (
    <div className="lp-plus" aria-hidden="true">
      <div className="lp-plus-bar">
        <span className="lp-glass lp-circle">
          <ChevronLeft size={ICON.nav} strokeWidth={ICON.stroke} color={COLOR.textPrimary} />
        </span>
        <span className="lp-glass lp-capsule" style={font('button', COLOR.textPrimary)}>
          Not now
        </span>
      </div>
      <Row progress={progress} i={0} reduced={reduced} className="lp-plus-head">
        <span className="lp-plus-disc" style={{ background: fillCss }}>
          <DiscMark height={30} fill="#FFFFFF" />
        </span>
        <span style={font('display', COLOR.textPrimary)}>Blend’n+</span>
        <span style={font('body', COLOR.textSecondary)}>{PLUS_TAGLINE}</span>
      </Row>
      <Row progress={progress} i={1} reduced={reduced}>
        <p className="lp-plus-h" style={font('heading', COLOR.textPrimary)}>
          What you get
        </p>
        <div className="lp-plus-gets">
          {PLUS_FEATURES.map((f) => {
            const Icon = ICONS[f.icon as keyof typeof ICONS]
            return (
              <span key={f.title} className="lp-plus-get">
                <Icon size={ICON.control} strokeWidth={ICON.stroke} color={COLOR.textPrimary} />
                <span>
                  <span style={font('bodyStrong', COLOR.textPrimary)}>{f.title}</span>
                  <span style={font('meta', COLOR.textSecondary)}>{f.detail}</span>
                </span>
              </span>
            )
          })}
        </div>
      </Row>
      <Row progress={progress} i={2} reduced={reduced} className="lp-never">
        <p style={font('heading', COLOR.textPrimary)}>{NEVER_TITLE}</p>
        {NEVER_FOR_SALE.map((item, i) => (
          <Row key={item} progress={progress} i={3 + i} reduced={reduced} className="lp-never-line">
            <span style={font('body', COLOR.textTertiary)}>—</span>
            <span style={font('body', COLOR.textPrimary)}>{item}</span>
          </Row>
        ))}
      </Row>
    </div>
  )
}

