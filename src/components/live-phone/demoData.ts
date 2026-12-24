/*
 * Fixed, invented demo data: no real events, venues, brands or people. The
 * pins sit in central Bengaluru (Lavelle Road, St Mark's Road, Church Street);
 * at load each one is moved onto the roof of the building under it, the way
 * a venue's public pin stands in its building.
 *
 * Chip lines use the app's formats (`chipLine` in lib/mapLit.ts): "LIVE ●"
 * for a live event, "Fri · 8 PM" for a later one, a venue's bucket
 * ("10–19 live"; nothing below 5).
 */
import type { VENUE_PLATES } from './ds'

export type Segment = 'events' | 'places'

export type DemoPlace = {
  id: string
  kind: 'event' | 'venue'
  live: boolean
  title: string
  /** The chip's second line, in the app's format. */
  line: string
  /** What a screen reader hears for the chip (`chipSpeech`). */
  speech: string
  at: [number, number]
  /** The card that rises. */
  category: string
  where: string
  when: string
  plate: keyof typeof VENUE_PLATES
  /** The event's photograph, over its plate. */
  cover?: string
}

/** Terrace Sessions' cover: whose photograph it is and its licence are in public/live-phone/CREDITS.md. */
export const JAZZ_COVER = '/live-phone/terrace-sessions.webp'

/** Where the map opens before its fix: central Bengaluru (HomeMap's DEFAULT_CENTRE), nudged onto Lavelle Road. */
export const CENTRE: [number, number] = [77.5972, 12.9705]

export const PLACES: DemoPlace[] = [
  {
    id: 'e1',
    kind: 'event',
    live: true,
    title: 'Terrace Sessions: Live Jazz',
    line: 'LIVE ●',
    speech: 'Terrace Sessions: Live Jazz, live now',
    at: [77.5968, 12.9709],
    category: 'Live music',
    where: 'Lantern Yard, Lavelle Road',
    when: 'Live now · till 11:30 PM',
    plate: 'liveMusic',
    cover: JAZZ_COVER,
  },
  {
    id: 'e2',
    kind: 'event',
    live: true,
    title: 'Board Game Social',
    line: 'LIVE ●',
    speech: 'Board Game Social, live now',
    at: [77.5981, 12.9713],
    category: 'Games',
    where: 'The Long Table, St Mark’s Road',
    when: 'Live now · till 10 PM',
    plate: 'cafe',
  },
  {
    id: 'e3',
    kind: 'event',
    live: false,
    title: 'Sundowner Comedy Hour',
    line: 'Fri · 8 PM',
    speech: 'Sundowner Comedy Hour, starts Fri 8 PM',
    at: [77.5959, 12.9700],
    category: 'Comedy',
    where: 'Third Floor Club, Vittal Mallya Road',
    when: 'Fri · 8 PM',
    plate: 'club',
  },
  {
    id: 'e4',
    kind: 'event',
    live: false,
    title: 'Vinyl Night',
    line: 'Sat · 9 PM',
    speech: 'Vinyl Night, starts Sat 9 PM',
    at: [77.5985, 12.9699],
    category: 'DJ sets',
    where: 'Copper Room, Church Street',
    when: 'Sat · 9 PM',
    plate: 'bar',
  },
  {
    id: 'e5',
    kind: 'event',
    live: false,
    title: 'Indie Film Club',
    line: 'Sun · 6 PM',
    speech: 'Indie Film Club, starts Sun 6 PM',
    at: [77.5973, 12.9720],
    category: 'Screenings',
    where: 'Monsoon Courtyard, Kasturba Road',
    when: 'Sun · 6 PM',
    plate: 'gardenBar',
  },
  {
    id: 'v1',
    kind: 'venue',
    live: true,
    title: 'Lantern Yard Brewhouse',
    line: '10–19 live',
    speech: 'Lantern Yard Brewhouse, 10–19 live',
    at: [77.5968, 12.9709],
    category: 'Brewery',
    where: 'Lavelle Road',
    when: 'Open till 1 AM',
    plate: 'brewery',
  },
  {
    id: 'v2',
    kind: 'venue',
    live: true,
    title: 'Monsoon Courtyard Café',
    line: '5–9 live',
    speech: 'Monsoon Courtyard Café, 5–9 live',
    at: [77.5973, 12.9720],
    category: 'Café',
    where: 'Kasturba Road',
    when: 'Open till 11 PM',
    plate: 'cafe',
  },
  {
    id: 'v3',
    kind: 'venue',
    live: true,
    title: 'Third Floor Listening Bar',
    line: '20+ live',
    speech: 'Third Floor Listening Bar, 20+ live',
    at: [77.5959, 12.9700],
    category: 'Bar',
    where: 'Vittal Mallya Road',
    when: 'Open till 1 AM',
    plate: 'bar',
  },
  {
    id: 'v4',
    kind: 'venue',
    live: false,
    title: 'The Long Table',
    line: '',
    speech: 'The Long Table',
    at: [77.5981, 12.9713],
    category: 'Garden bar',
    where: 'St Mark’s Road',
    when: 'Open till midnight',
    plate: 'gardenBar',
  },
]

export const placesFor = (segment: Segment) => PLACES.filter((p) => (segment === 'events' ? p.kind === 'event' : p.kind === 'venue'))

/** The room in step 3: an invented event. */
export const ROOM = { title: 'Terrace Sessions: Live Jazz', plate: 'liveMusic' as const, cover: JAZZ_COVER, date: '17 Oct' }

/** What the room says, in order; `you` is the sender's own held-back message. Pseudonyms are drawn from the app's word lists. */
export const SCRIPT: { from: string; text: string; time: string; you?: boolean; held?: boolean }[] = [
  { from: 'Cosmic Panda', text: 'the trio just started a second set', time: '9:12 PM' },
  { from: 'Silent Otter', text: 'saving two seats by the railing if anyone’s still outside', time: '9:14 PM' },
  { from: 'Amber Fox', text: 'the queue at the stairs is moving fast now', time: '9:15 PM' },
  { from: 'Velvet Heron', text: 'anyone know if they take requests?', time: '9:17 PM' },
  { from: 'you', text: 'held', time: '9:18 PM', you: true, held: true },
]

/**
 * Words the sandbox holds back, to show what the app draws when moderation
 * withholds a message. A demo list, not the app's: the real check is the
 * server's (keyword filter, spam check, OpenAI moderation).
 */
export const DEMO_FLAGGED = ['idiot', 'loser', 'stupid', 'shut up']
