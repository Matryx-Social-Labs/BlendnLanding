/*
 * Step 1, "Find what's on": the Pulse. The live map, the top bar, the
 * Events | Places drawer (lib/home.ts snaps), the tab bar, and the card that
 * rises when a lit place is tapped.
 *
 * Scroll: the drawer settles from half to peek as the camera tilts in
 * (LiveMap), and at the end of the step the nearest live event's card rises.
 * Every in-phone visual is aria-hidden; the controls are real, labelled buttons.
 */
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform, type MotionValue } from 'framer-motion'
import { Bell, Calendar, CircleUserRound, Info, MapPin, MessageCircle, Navigation, Radio, Search, SlidersHorizontal, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { mapCreditLine } from './app-source/mapStyleEmber'
import { MAP_THEME } from './app-source/mapTheme'
import { TABS } from './app-source/chat'
import { PLACES, placesFor, type Segment } from './demoData'
import { bezier, COLOR, font, ICON, SIZE, SPACE, span, spring } from './ds'
import { Badge, DiscMark } from './parts'
import { Cover, Person } from './photos'

const LiveMap = lazy(() => import('./LiveMap'))

/** lib/home.ts: the drawer's header (handle 44 + Events | Places 48 + 8) and the Places summary line. */
const DRAWER_HEADER = 44 + SIZE.control + 8
const PEEK_LINE = 28
/** The screen: 874 pt tall, a 34 pt home-indicator inset; the tab bar's top edge. */
const SCREEN_H = 874
const TAB_BAR_TOP = SCREEN_H - 34 - SIZE.tabBar
/** `drawerSnapPoints`: half is the middle of the screen, peek rests on the tab bar. */
const HALF = Math.round(SCREEN_H / 2)
const peekFor = (segment: Segment) => TAB_BAR_TOP - DRAWER_HEADER - (segment === 'places' ? PEEK_LINE : 0)
/** The drawer settles from half to peek over this part of the step; the auto card rises over the last. */
const DRAWER_SPAN: [number, number] = [0.08, 0.42]
const CARD_SPAN: [number, number] = [0.9, 1]

const sheetEase = bezier('sheet')
const entrance = bezier('entrance')
const ICONS = { radio: Radio, calendar: Calendar, 'message-circle': MessageCircle, 'circle-user-round': CircleUserRound } as const

const noSubscribe = () => () => {}
let webglCached: boolean | null = null

/** WebGL, or the poster stays. Asked once. */
function hasWebGL(): boolean {
  if (webglCached !== null) return webglCached
  try {
    const c = document.createElement('canvas')
    webglCached = !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    webglCached = false
  }
  return webglCached
}

export { TabBar }

export function FindScreen({ progress, reduced, near }: { progress: MotionValue<number>; reduced: boolean; near: boolean }) {
  const [segment, setSegment] = useState<Segment>('events')
  const [selected, setSelected] = useState<string | null>(null)
  const [mapState, setMapState] = useState<'poster' | 'ready' | 'failed'>('poster')
  // Read on the client only (false on the server, which renders this first).
  const webgl = useSyncExternalStore(noSubscribe, hasWebGL, () => false)
  const peek = useMotionValue(peekFor('events'))
  const drawerTop = useTransform<number, number>([progress, peek], ([p, pk]) => {
    const t = reduced ? 1 : sheetEase(span(p, ...DRAWER_SPAN))
    return HALF + (pk - HALF) * t
  })
  // At peek only the header is left showing: the pane under it goes as the drawer settles.
  const paneOpacity = useTransform(progress, (p) => (reduced ? 0 : 1 - span(p, DRAWER_SPAN[0], DRAWER_SPAN[0] + (DRAWER_SPAN[1] - DRAWER_SPAN[0]) * 0.6)))
  // The auto card at the end of the scrub, until somebody taps a place themselves.
  const [auto, setAuto] = useState(false)
  useMotionValueEvent(progress, 'change', (p) => setAuto(!reduced && p >= CARD_SPAN[0]))
  const cardRise = useTransform(progress, (p) => (selected ? 1 : entrance(span(p, ...CARD_SPAN))))

  useEffect(() => {
    const controls = animate(peek, peekFor(segment), reduced ? { duration: 0 } : spring('settle'))
    return () => controls.stop()
  }, [segment, reduced, peek])

  const autoId = placesFor(segment).find((p) => p.live)?.id ?? null
  const shownId = selected ?? (auto ? autoId : null)
  const card = PLACES.find((p) => p.id === shownId) ?? null
  const choose = (s: Segment) => {
    setSegment(s)
    setSelected(null)
  }

  return (
    <div className="lp-find">
      <div className="lp-map-wrap">
        <div className={`lp-poster${mapState === 'ready' ? ' is-gone' : ''}`} aria-hidden="true" />
        {near && webgl ? (
          <Suspense fallback={null}>
            <LiveMap
              progress={progress}
              drawerTop={drawerTop}
              reduced={reduced}
              segment={segment}
              selected={selected}
              onSelect={setSelected}
              onReady={() => setMapState('ready')}
              onFail={() => setMapState('failed')}
            />
          </Suspense>
        ) : null}
      </div>

      <div className="lp-topbar" aria-hidden="true">
        <span className="lp-glass lp-wordmark" style={font('title')}>Blend’n</span>
        <span className="lp-glass lp-circle lp-bell">
          <Bell size={ICON.nav} strokeWidth={ICON.stroke} color={COLOR.textPrimary} />
          <Badge count={2} />
        </span>
      </div>
      <p className="lp-credit" style={{ ...font('caption'), color: MAP_THEME.credit.color, opacity: MAP_THEME.credit.opacity }}>
        {mapCreditLine(false, true)}
      </p>

      <motion.span className="lp-glass lp-circle lp-locate" aria-hidden="true" style={{ y: useTransform(drawerTop, (t) => t - MAP_THEME.locate.gapPx - SIZE.circleButton) }}>
        <Navigation size={ICON.control} strokeWidth={ICON.stroke} color={COLOR.textPrimary} />
      </motion.span>

      <PlaceCard place={card} rise={cardRise} reduced={reduced} drawerTop={drawerTop} onClose={() => setSelected(null)} interactive={!!selected} />

      <motion.section className="lp-drawer" style={{ y: drawerTop }} aria-label="Events and places">
        <div className="lp-handle" aria-hidden="true">
          <span />
        </div>
        <div className="lp-titletabs" role="tablist" aria-label="Show on the map">
          <div className="lp-titletabs-words">
            {(['events', 'places'] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={segment === s}
                className="lp-titletab"
                style={{ ...font('title'), color: segment === s ? COLOR.textPrimary : COLOR.textTertiary }}
                onClick={() => choose(s)}
              >
                {s === 'events' ? 'Events' : 'Places'}
                {segment === s ? <motion.span layoutId="lp-underline" className="lp-underline" transition={reduced ? { duration: 0 } : spring('snap')} /> : null}
              </button>
            ))}
          </div>
          <span className="lp-city" aria-hidden="true" style={font('meta')}>
            <MapPin size={ICON.inline} strokeWidth={ICON.stroke} />
            Bengaluru
          </span>
        </div>
        {segment === 'places' ? (
          <p className="lp-peekline" aria-hidden="true" style={font('meta', COLOR.textSecondary)}>
            3 places live · 4 open tonight
          </p>
        ) : null}
        <motion.div aria-hidden="true" style={{ opacity: paneOpacity }}>
          <div className="lp-search-row">
            <span className="lp-search" style={font('body', COLOR.textPlaceholder)}>
              <Search size={ICON.control} strokeWidth={ICON.stroke} color={COLOR.textSecondary} />
              {segment === 'events' ? 'Search events…' : 'Search places'}
            </span>
            <span className="lp-circle lp-filter">
              <SlidersHorizontal size={ICON.control} strokeWidth={ICON.stroke} color={COLOR.textPrimary} />
            </span>
          </div>
          <div className="lp-section-head">
            <span style={font('heading', COLOR.textPrimary)}>
              Featured <span style={{ color: COLOR.textSecondary }}>· 4</span>
            </span>
            <span className="lp-why" style={font('button', COLOR.textPrimary)}>
              <Info size={ICON.control} strokeWidth={ICON.stroke} />
              Why these?
            </span>
          </div>
          <div className="lp-featured">
            {placesFor('events')
              .slice(0, 2)
              .map((p) => (
                <span key={p.id} className="lp-feature-card">
                  <Cover k={p.cover} />
                  <span className="lp-tag" style={font('label', COLOR.textPrimary)}>
                    {p.category}
                  </span>
                </span>
              ))}
          </div>
        </motion.div>
      </motion.section>

      <TabBar />
    </div>
  )
}

/** The card a lit place opens: plate, category, name, where and when. It rises on `settle`; under Reduce Motion it fades. */
function PlaceCard({
  place,
  rise,
  reduced,
  drawerTop,
  onClose,
  interactive,
}: {
  place: (typeof PLACES)[number] | null
  rise: MotionValue<number>
  reduced: boolean
  drawerTop: MotionValue<number>
  onClose: () => void
  interactive: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const y = useTransform<number, number>([rise, drawerTop], ([r, top]) => top - SPACE.md - 132 + (reduced ? 0 : (1 - r) * 48))
  const opacity = useTransform(rise, [0, 0.6], [0, 1])
  if (!place) return null
  const look = MAP_THEME[place.kind]
  return (
    <motion.div
      ref={ref}
      key={place.id}
      className="lp-card"
      style={{ y, opacity }}
      initial={interactive && !reduced ? { scale: 0.96 } : false}
      animate={{ scale: 1 }}
      transition={spring('settle')}
      role={interactive ? 'dialog' : undefined}
      aria-label={interactive ? place.title : undefined}
      aria-hidden={interactive ? undefined : true}
    >
      <span className="lp-card-plate">
        <Cover k={place.cover} />
      </span>
      <span className="lp-card-text">
        <span style={font('label', place.live ? COLOR.live : look.crown)}>{place.live ? (place.kind === 'event' ? 'Live now' : place.line) : place.category}</span>
        <span className="lp-card-title" style={font('heading', COLOR.textPrimary)}>
          {place.title}
        </span>
        <span style={font('meta', COLOR.textSecondary)}>{place.where}</span>
        <span style={font('meta', COLOR.textSecondary)}>{place.when}</span>
      </span>
      {interactive ? (
        <button type="button" className="lp-card-close" aria-label="Close" onClick={onClose}>
          <X size={ICON.control} strokeWidth={ICON.stroke} />
        </button>
      ) : null}
    </motion.div>
  )
}

/** The tab bar (ds/TabBar): Pulse · Going · the disc · Banter · Me in a 64 pt capsule. Decorative here. */
function TabBar() {
  const tab = ({ key, label, icon }: (typeof TABS)[number]) => {
    const on = key === 'pulse'
    const Icon = ICONS[icon as keyof typeof ICONS]
    return (
      <span key={key} className={`lp-tab${on ? ' is-on' : ''}`}>
        {key === 'me' ? (
          // The design's Me: your photo (TabBar's `mePhoto`), sharp, since it's you. The generic glyph is SCRUM-787.
          <span className={`lp-me${on ? ' is-on' : ''}`}>
            <Person who="you" size={ICON.nav} shown />
          </span>
        ) : (
          <Icon size={ICON.nav} strokeWidth={on ? ICON.strokeActive : ICON.stroke} color={on ? COLOR.textPrimary : COLOR.textSecondary} />
        )}
        <span style={{ ...font('caption', on ? COLOR.textPrimary : COLOR.textSecondary), fontWeight: on ? 700 : 500 }}>{label}</span>
      </span>
    )
  }
  return (
    <div className="lp-glass lp-tabbar" aria-hidden="true">
      {TABS.slice(0, 2).map(tab)}
      <span className="lp-tab">
        <span className="lp-disc">
          <DiscMark height={26} />
        </span>
      </span>
      {TABS.slice(2).map(tab)}
    </div>
  )
}

