/*
 * What a sender sees when moderation holds a message back, drawn the app's way
 * (ds/ChatBubble's removed state in ds/DashedFrame, and the room's toast): the
 * Safety section's picture. Decorative; the section's text says it.
 */
import { Info } from 'lucide-react'

import { WITHHELD_TOAST } from './app-source/chat'
import { COLOR, font, ICON } from './ds'
import { useCdnFonts } from './fonts'
import { Bubble } from './Bubble'

export function HeldBack({ className }: { className?: string }) {
  useCdnFonts()
  return (
    <div className={`lp-root lp-heldback${className ? ` ${className}` : ''}`} aria-hidden="true">
      <div className="lp-heldback-toast">
        <Info size={ICON.control} strokeWidth={ICON.stroke} color={COLOR.textPrimary} />
        <span style={{ ...font('meta', COLOR.textPrimary), fontWeight: 500 }}>{WITHHELD_TOAST}</span>
      </div>
      <Bubble from="you" text="" time="9:18 PM" mine held />
    </div>
  )
}
