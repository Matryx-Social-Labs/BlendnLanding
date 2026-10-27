/*
 * One message, drawn as ds/ChatBubble draws it in a room: the name once, the
 * 32 pt creature, a 20 pt radius with a 6 pt tail on the sender's side, the mono
 * time under it; removed by moderation, it keeps its place in ds/DashedFrame.
 * No motion here, so the Safety card can use it without the scroll machinery.
 */
import { BUBBLE, REMOVED_WORDS } from './app-source/chat'
import { COLOR, font, timeFont } from './ds'
import { Creature } from './parts'

const DASH = { stroke: 1.5, dash: '6 4' }
/** chatShared `emojiOnly`: one to three emoji and nothing else. */
const EMOJI_ONLY = /^(?:\p{Extended_Pictographic}\uFE0F?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*\s*){1,3}$/u

/** DashedFrame: an SVG rect over the bubble's box, 1.5 pt, dash 6 gap 4, in `inputBorder`. */
function DashedFrame() {
  return (
    <svg className="lp-dashed" aria-hidden="true" width="100%" height="100%">
      <rect x={DASH.stroke / 2} y={DASH.stroke / 2} width={`calc(100% - ${DASH.stroke}px)`} height={`calc(100% - ${DASH.stroke}px)`} rx={BUBBLE.radius - DASH.stroke / 2} fill="none" stroke={COLOR.inputBorder} strokeWidth={DASH.stroke} strokeDasharray={DASH.dash} />
    </svg>
  )
}

export function Bubble({ from, text, time, mine, held }: { from: string; text: string; time: string; mine?: boolean; held?: boolean }) {
  const removed = held ? `${REMOVED_WORDS.text}.` : text
  return (
    <div className={`lp-msg${mine ? ' is-mine' : ''}`}>
      {!mine ? (
        <span className="lp-msg-name" style={font('meta', COLOR.textSecondary)}>
          {from}
        </span>
      ) : null}
      <div className="lp-msg-line">
        {!mine ? <Creature pseudonym={from} size={BUBBLE.avatar} /> : null}
        <div
          className={`lp-bubble${!held && EMOJI_ONLY.test(text.trim()) ? ' is-emoji' : ''}`}
          style={{
            ...font('body', held ? COLOR.textSecondary : COLOR.textPrimary),
            background: held ? 'transparent' : mine ? COLOR.surfaceRaised : COLOR.surfaceSunken,
            [mine ? 'borderBottomRightRadius' : 'borderBottomLeftRadius']: BUBBLE.tail,
          }}
        >
          {held ? <DashedFrame /> : null}
          {removed}
        </div>
      </div>
      <span className="lp-msg-time" style={timeFont}>
        {time}
      </span>
    </div>
  )
}

