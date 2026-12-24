/*
 * Step 3, "Be somebody else for the night": an event's room. The app's top
 * bar, guidelines banner, date chip, bubbles (ds/ChatBubble: name once, the
 * 32 pt creature, 20 pt radius with a 6 pt tail, the mono time), the dashed
 * "removed by moderation" frame (ds/DashedFrame) and its toast, and the
 * composer, which here is a local sandbox: nothing leaves the page.
 *
 * Scroll: the messages arrive one by one (#13 arrive: a 12 pt rise and a fade
 * on the entrance curve), the list keeping its newest at the bottom, all by
 * transform and opacity written straight to the elements, never React state.
 */
import { animate, useMotionValue, type MotionValue } from 'framer-motion'
import { ChevronLeft, EllipsisVertical, Info, Send, Shield } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'

import { AI_MODERATION_NOTICE, COMPOSER_PLACEHOLDER, GUIDELINES_LINE, WITHHELD_TOAST } from './app-source/chat'
import { DEMO_FLAGGED, ROOM, SCRIPT } from './demoData'
import { bezier, COLOR, font, ICON, RISE, span } from './ds'
import { plate } from './parts'
import { Bubble } from './Bubble'

/** Each scripted message arrives over its own window of the step. */
const FIRST = 0.08
const STEP = 0.16
const LENGTH = 0.12
/** The toast comes in with the held message and stays to the step's end (its dwell, on a scroll). */
const TOAST_AFTER = FIRST + (SCRIPT.length - 1) * STEP + LENGTH * 0.6
/** The card is gone, as after "Got it", over the 12 pt it stands under the top bar: it is never cut by it. */
const CARD_OUT = 12
/** #12 send: the new bubble starts at the composer's field and travels 56 pt over 300 ms. */
const SEND = { from: 56, ms: 300 }

const entrance = bezier('entrance')
const sendEase = bezier('sendVertical')

type Sent = { id: number; text: string; held: boolean; time: string }

const isFlagged = (text: string) => DEMO_FLAGGED.some((w) => text.toLowerCase().includes(w))
const clock = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

export function RoomScreen({ progress, reduced, onSend }: { progress: MotionValue<number>; reduced: boolean; onSend?: (held: boolean) => void }) {
  const list = useRef<HTMLDivElement>(null)
  const column = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const toast = useRef<HTMLDivElement>(null)
  const items = useRef<(HTMLDivElement | null)[]>([])
  const bottoms = useRef<number[]>([])
  const [sent, setSent] = useState<Sent[]>([])
  const [draft, setDraft] = useState('')
  // Once somebody sends, the room is theirs: every scripted message stays in.
  const forced = sent.length > 0
  const shift = useMotionValue(0)

  /** Where each item's bottom sits in the column, measured once laid out (and again on resize or new messages). */
  const measure = useCallback(() => {
    bottoms.current = items.current.map((el) => (el ? el.offsetTop + el.offsetHeight : 0))
  }, [])

  /** One scroll frame: each message's entrance, and the column kept so the newest arrived one sits at the bottom. */
  const update = useCallback(() => {
    const listEl = list.current
    const col = column.current
    if (!listEl || !col) return
    const p = reduced || forced ? 1 : progress.get()
    const view = listEl.clientHeight
    const header = items.current[0]
    // The list's head (banner + date) is always "in"; script message i is item i + 1.
    let bottom = header ? header.offsetTop + header.offsetHeight : 0
    SCRIPT.forEach((_, i) => {
      const el = items.current[i + 1]
      if (!el) return
      const t = reduced || forced ? 1 : entrance(span(p, FIRST + i * STEP, FIRST + i * STEP + LENGTH))
      el.style.opacity = String(t)
      el.style.transform = `translateY(${(1 - t) * RISE.message}px)`
      el.style.visibility = t > 0 ? 'visible' : 'hidden'
      const b = bottoms.current[i + 1] ?? 0
      bottom = bottom + (b - bottom) * Math.min(1, t * 1.15)
    })
    // Sent messages are always in; the list follows the newest.
    const lastSent = bottoms.current[SCRIPT.length + sent.length] ?? 0
    if (sent.length) bottom = Math.max(bottom, lastSent)
    const y = Math.min(0, view - bottom) + shift.get()
    col.style.transform = `translateY(${y}px)`
    if (card.current) card.current.style.opacity = String(1 - span(bottom - view, 0, CARD_OUT))
    if (toast.current) {
      const show = sent.length ? (sent[sent.length - 1].held ? 1 : 0) : reduced ? 1 : span(p, TOAST_AFTER, TOAST_AFTER + 0.05)
      toast.current.style.opacity = String(show)
      toast.current.style.transform = `translateY(${(1 - show) * -8}px)`
    }
  }, [progress, reduced, forced, sent, shift])

  useLayoutEffect(() => {
    measure()
    update()
  }, [measure, update, sent])

  useEffect(() => {
    const unsub = progress.on('change', update)
    const unshift = shift.on('change', update)
    const ro = new ResizeObserver(() => {
      measure()
      update()
    })
    if (list.current) ro.observe(list.current)
    if (column.current) ro.observe(column.current)
    document.fonts?.ready.then(() => {
      measure()
      update()
    })
    return () => {
      unsub()
      unshift()
      ro.disconnect()
    }
  }, [progress, update, measure, shift])

  const send = (e: FormEvent) => {
    e.preventDefault()
    const text = draft.trim()
    if (!text) return
    const held = isFlagged(text)
    setSent((s) => [...s, { id: Date.now(), text, held, time: clock() }])
    setDraft('')
    onSend?.(held)
    // #12: the list travels up with the new bubble; under Reduce Motion it is simply there.
    if (!reduced) {
      shift.set(SEND.from)
      animate(shift, 0, { duration: SEND.ms / 1000, ease: (t) => sendEase(t) })
    }
  }

  return (
    <div className="lp-room">
      <div className="lp-room-list" ref={list} aria-hidden="true">
        <div className="lp-room-column" ref={column}>
          <div ref={(el) => void (items.current[0] = el)} className="lp-room-head">
            <div className="lp-banner" ref={card}>
              <Shield size={ICON.control} strokeWidth={ICON.stroke} color={COLOR.textPrimary} />
              <p style={font('meta', COLOR.textPrimary)}>{GUIDELINES_LINE}</p>
              <p style={font('meta', COLOR.textPrimary)}>
                {AI_MODERATION_NOTICE} See the <u style={{ fontWeight: 700 }}>privacy policy</u>.
              </p>
              <p style={font('meta', COLOR.textPrimary)}>
                Read the <u style={{ fontWeight: 700 }}>community guidelines</u>.
              </p>
              <span style={font('button', COLOR.textPrimary)}>Got it</span>
            </div>
            <span className="lp-datechip" style={font('caption', COLOR.textSecondary)}>
              Today
            </span>
          </div>
          {SCRIPT.map((m, i) => (
            <div key={i} ref={(el) => void (items.current[i + 1] = el)} className="lp-item">
              <Bubble from={m.from} text={m.text} time={m.time} mine={m.you} held={m.held} />
            </div>
          ))}
          {sent.map((m, i) => (
            <div key={m.id} ref={(el) => void (items.current[SCRIPT.length + 1 + i] = el)} className="lp-item">
              <Bubble from="you" text={m.text} time={m.time} mine held={m.held} />
            </div>
          ))}
        </div>
      </div>

      <div className="lp-glass lp-room-bar" aria-hidden="true">
        <ChevronLeft size={ICON.nav} strokeWidth={ICON.stroke} color={COLOR.textPrimary} />
        <span className="lp-room-thumb" style={{ background: plate(ROOM.plate, ROOM.cover) }} />
        <span className="lp-room-title" style={font('bodyStrong', COLOR.textPrimary)}>
          {ROOM.title}
        </span>
        <EllipsisVertical size={ICON.nav} strokeWidth={ICON.stroke} color={COLOR.textPrimary} />
      </div>

      <div className="lp-glass lp-toast" ref={toast} aria-hidden="true">
        <Info size={ICON.control} strokeWidth={ICON.stroke} color={COLOR.textPrimary} aria-hidden="true" />
        <span style={{ ...font('meta', COLOR.textPrimary), fontWeight: 500 }}>{WITHHELD_TOAST}</span>
      </div>

      <form className="lp-glass lp-composer" onSubmit={send}>
        <label className="lp-visually-hidden" htmlFor="lp-composer-input">
          Message the room (a sandbox on this page: nothing is sent)
        </label>
        <input
          id="lp-composer-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={COMPOSER_PLACEHOLDER}
          autoComplete="off"
          maxLength={200}
          style={font('body', COLOR.textPrimary)}
        />
        <button type="submit" className="lp-send" aria-label="Send" disabled={!draft.trim()}>
          <Send size={ICON.control} strokeWidth={ICON.stroke} />
        </button>
      </form>
    </div>
  )
}
