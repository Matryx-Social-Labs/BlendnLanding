/*
 * The Pulse map, live: maplibre-gl with the app's own style (EMBER_MAP_STYLE),
 * the city's buildings (CITY_BUILDINGS), its moonlight (MAP_THEME.light), and
 * the stage-1 lit copy (lib/mapLit.ts `bandsFor` / `glowFor`) over
 * OpenFreeMap's buildings. No key, no Blend'n tiles, no secret.
 *
 * Scroll-scrubbed: `progress` (0–1) drives the camera and the lighting through
 * `jumpTo` and feature-state, once per frame at most, never through React state.
 * maplibre-gl is imported here only, and this module is itself lazy (FindScreen).
 */
import type { LightSpecification, StyleSpecification } from '@maplibre/maplibre-gl-style-spec'
import { Map as MapLibre, Marker, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
// maplibre-gl 6 finds its worker beside its own module; a bundler moves both, so it is told where.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import type { MotionValue } from 'framer-motion'
import { useEffect, useRef } from 'react'

import { bandsFor, chipBox, chipLiftPx, pickChips, footprintKey, glowFor, glowRadius, nearestTo, topOfM, type LitPlace, type Ring } from './app-source/mapLit'
import { BUILDING_LAYER_ID, buildingHeights, CITY_BUILDINGS, EMBER_MAP_STYLE, LABELS_FROM_LAYER_ID } from './app-source/mapStyleEmber'
import { MAP_THEME } from './app-source/mapTheme'
import { CENTRE, PLACES, type DemoPlace, type Segment } from './demoData'
import { bezier, SPACE, span } from './ds'

/** The screen the map fills, in points. */
const SCREEN = { width: 402, height: 874 }
/** Where the top bar ends (safe area + the Blend'n capsule + its gap): the map keeps what matters below it. */
export const TOP_CHROME = 115
/** The map credit's line under the top bar: no chip covers it. */
const CREDIT_LINE = 20
/** The scrub's camera: from the city, flat, to the app's own opening view (MAP_THEME.camera). */
const FROM = { zoom: 13.4, pitch: 0, bearing: 0 }
const TO = { zoom: MAP_THEME.camera.zoom, pitch: MAP_THEME.camera.pitch, bearing: -17 }
/** The camera eases over the first half of the step; the buildings then light one by one. */
const CAMERA_SPAN: [number, number] = [0, 0.5]
const LIGHT_FROM = 0.42
const LIGHT_STEP = 0.08
const LIGHT_LENGTH = 0.14
/** How far around a pin a building is looked for, in pixels at the final view. */
const SNAP_PX = 28
/** The tile cache never needs more than the scrub's few zooms. */
const MAX_PIXEL_RATIO = 2

const ease = bezier('standard')

setWorkerUrl(workerUrl)

export type MapHandle = { ready: boolean }

type Props = {
  progress: MotionValue<number>
  drawerTop: MotionValue<number>
  reduced: boolean
  segment: Segment
  selected: string | null
  onSelect: (id: string) => void
  onReady: () => void
  onFail: () => void
}

/** Ray casting on one ring, `[lng, lat]` pairs (lib/homeMap's `inRing`). */
function inRing([x, y]: [number, number], ring: number[][]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

const centroid = (ring: number[][]): [number, number] => {
  const pts = ring.slice(0, -1)
  return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length]
}

const polygonsOf = (g: GeoJSON.Geometry): Ring[][] => (g.type === 'Polygon' ? [g.coordinates as Ring[]] : g.type === 'MultiPolygon' ? (g.coordinates as Ring[][]) : [])

/** The building a pin stands in at the current view: the one containing it, else the nearest within SNAP_PX. */
function buildingAt(map: MapLibre, at: [number, number]): { rings: Ring[]; height: number; base: number } | null {
  const p = map.project(at)
  const features = map.queryRenderedFeatures(
    [
      [p.x - SNAP_PX, p.y - SNAP_PX],
      [p.x + SNAP_PX, p.y + SNAP_PX],
    ],
    { layers: [BUILDING_LAYER_ID] }
  )
  let best: { rings: Ring[]; height: number; base: number; d: number } | null = null
  for (const f of features) {
    const { height, base } = buildingHeights(f.properties)
    for (const rings of polygonsOf(f.geometry)) {
      const c = map.project(centroid(rings[0]) as [number, number])
      const d = inRing(at, rings[0]) ? -1 : Math.hypot(c.x - p.x, c.y - p.y)
      if (!best || d < best.d) best = { rings, height, base, d }
    }
  }
  return best && { rings: best.rings, height: best.height, base: best.base }
}

/** The lighting order: the current segment's places, nearest the centre first. */
const orderFor = (segment: Segment, lit: Map<string, LitPlace>) =>
  nearestTo(
    PLACES.filter((p) => (segment === 'events' ? p.kind === 'event' : p.kind === 'venue')).map((p) => ({ id: p.id, at: lit.get(p.id)?.at ?? p.at })),
    CENTRE,
    MAP_THEME.lit.max
  ).map((p) => p.id)

/** Where the scrub has each place: 0 dark, 1 lit. */
const litAt = (p: number, i: number) => ease(span(p, LIGHT_FROM + i * LIGHT_STEP, LIGHT_FROM + i * LIGHT_STEP + LIGHT_LENGTH))

/** The style the app draws, with the city's buildings, the glow under them, the lit copy over them, and the far-zoom pin dots. */
function styleWithLayers() {
  const style = structuredClone(EMBER_MAP_STYLE)
  const at = style.layers.findIndex((l) => l.id === LABELS_FROM_LAYER_ID)
  const glow = (id: string, beacon: boolean, opacity: number) => ({
    id,
    type: 'circle' as const,
    source: 'lit-glow',
    filter: ['==', ['get', 'beacon'], beacon],
    paint: {
      'circle-color': ['get', 'color'],
      'circle-radius': glowRadius(),
      'circle-blur': 1,
      'circle-pitch-alignment': 'map',
      'circle-pitch-scale': 'map',
      'circle-opacity': ['*', opacity, ['coalesce', ['feature-state', 't'], 0]],
    },
  })
  const t = ['coalesce', ['feature-state', 't'], 0]
  // The light climbs the building: each band is drawn up to `t` of the place's top.
  const upTo = (key: string) => ['min', ['get', key], ['*', ['get', 'top'], t]]
  const added = [
    glow('glow-still', false, MAP_THEME.glow.still),
    glow('glow-beacon', true, MAP_THEME.glow.beacon),
    {
      id: CITY_BUILDINGS.id,
      type: 'fill-extrusion' as const,
      source: CITY_BUILDINGS.source,
      'source-layer': CITY_BUILDINGS.sourceLayer,
      minzoom: CITY_BUILDINGS.minzoom,
      filter: CITY_BUILDINGS.filter,
      paint: CITY_BUILDINGS.paint,
    },
    {
      id: 'lit-buildings',
      type: 'fill-extrusion' as const,
      source: 'lit-buildings',
      paint: {
        'fill-extrusion-color': ['get', 'color'],
        'fill-extrusion-height': upTo('height'),
        'fill-extrusion-base': upTo('base'),
        'fill-extrusion-opacity': 1,
        'fill-extrusion-vertical-gradient': false,
      },
    },
  ]
  const dots = [
    {
      id: 'pin-glow',
      type: 'circle' as const,
      source: 'pins',
      maxzoom: MAP_THEME.city.minZoom,
      paint: { 'circle-color': ['get', 'color'], 'circle-radius': ['*', ['get', 'glow'], MAP_THEME.pin.glowPxPerStep], 'circle-blur': 1, 'circle-opacity': MAP_THEME.pin.glowOpacity },
    },
    {
      id: 'pin-dot',
      type: 'circle' as const,
      source: 'pins',
      maxzoom: MAP_THEME.city.minZoom,
      paint: { 'circle-color': ['get', 'color'], 'circle-radius': MAP_THEME.pin.dotRadiusPx, 'circle-stroke-color': MAP_THEME.pin.dotStroke, 'circle-stroke-width': MAP_THEME.pin.dotStrokePx },
    },
  ]
  const empty = { type: 'FeatureCollection', features: [] }
  return {
    ...style,
    sources: {
      ...style.sources,
      'lit-buildings': { type: 'geojson', data: empty, promoteId: 'id' },
      'lit-glow': { type: 'geojson', data: empty, promoteId: 'id' },
      pins: { type: 'geojson', data: empty },
    },
    layers: [...style.layers.slice(0, at), ...added, ...style.layers.slice(at), ...dots],
  } as unknown as StyleSpecification
}

/** `t` of the way from a to b. */
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** The chip over a lit roof (MapLitLayers' MapChip): name, line, a stem in the crown colour. A real button. */
function chipElement(place: DemoPlace, onSelect: (id: string) => void): HTMLButtonElement {
  const look = MAP_THEME[place.kind]
  const el = document.createElement('button')
  el.type = 'button'
  el.className = 'lp-chip'
  el.setAttribute('aria-label', place.speech)
  el.style.setProperty('--crown', look.crown)
  const liveLine = place.live && place.kind === 'event'
  el.innerHTML = `<span class="lp-chip-body">${place.kind === 'venue' ? '<svg class="lp-chip-pin" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M20 10c0 4.99-5.54 10.19-7.4 11.8a1 1 0 0 1-1.2 0C9.54 20.19 4 14.99 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>' : ''}<span class="lp-chip-text"><span class="lp-chip-title"></span>${place.line ? `<span class="lp-chip-line${liveLine ? ' is-live' : ''}"></span>` : ''}</span></span><span class="lp-chip-stem"></span>`
  el.querySelector('.lp-chip-title')!.textContent = place.title
  const line = el.querySelector('.lp-chip-line')
  if (line) line.textContent = place.line
  el.addEventListener('click', (e) => {
    e.stopPropagation()
    onSelect(place.id)
  })
  return el
}

export default function LiveMap({ progress, drawerTop, reduced, segment, selected, onSelect, onReady, onFail }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const state = useRef({ segment, selected, reduced })
  state.current = { segment, selected, reduced }
  const api = useRef<{ apply: () => void } | null>(null)

  useEffect(() => {
    const el = container.current
    if (!el) return
    let disposed = false
    let frame = 0
    const lit = new Map<string, LitPlace>()
    const markers = new Map<string, { marker: Marker; el: HTMLButtonElement; top: number; size: { width: number; height: number } }>()
    const applied = new Map<string, number>()
    let order: string[] = []
    let orderFor_: Segment | null = null
    let pinKind: Segment | null = null

    let made: MapLibre | null = null
    try {
      made = new MapLibre({
        container: el,
        style: styleWithLayers(),
        center: CENTRE,
        zoom: TO.zoom,
        pitch: TO.pitch,
        bearing: TO.bearing,
        interactive: false,
        attributionControl: false,
        pixelRatio: Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO),
        maxPitch: 60,
        fadeDuration: 0,
        canvasContextAttributes: { antialias: true },
      })
    } catch {
      made = null
    }
    if (!made) {
      onFail()
      return
    }
    const m: MapLibre = made
    // The picture is the step text's; the chips are the controls.
    m.getCanvas().setAttribute('aria-hidden', 'true')
    m.getCanvas().tabIndex = -1
    m.on('error', (e) => console.warn('[live-phone] map error', e?.error?.message ?? e))

    /** One frame of the scrub: camera, the lit places, their chips. Called at most once per animation frame. */
    const apply = () => {
      frame = 0
      if (disposed) return
      const { segment: seg, selected: sel, reduced: still } = state.current
      const p = still ? 1 : progress.get()
      const c = still ? 1 : ease(span(p, ...CAMERA_SPAN))
      const camera = { zoom: mix(FROM.zoom, TO.zoom, c), pitch: mix(FROM.pitch, TO.pitch, c), bearing: mix(FROM.bearing, TO.bearing, c) }
      const bottom = SCREEN.height - drawerTop.get()
      m.jumpTo({ center: CENTRE, ...camera, padding: { top: TOP_CHROME, bottom, left: 0, right: 0 } })
      if (orderFor_ !== seg) {
        order = orderFor(seg, lit)
        orderFor_ = seg
      }
      const lift = (top: number) => chipLiftPx(top, { zoom: camera.zoom, pitch: camera.pitch, latitude: CENTRE[1] })
      const candidates: { item: string; box: ReturnType<typeof chipBox> }[] = []
      const fades = new Map<string, number>()
      for (const place of PLACES) {
        const i = order.indexOf(place.id)
        const t = i < 0 ? 0 : still ? 1 : litAt(p, i)
        if (Math.abs((applied.get(place.id) ?? -1) - t) > 0.002) {
          m.setFeatureState({ source: 'lit-buildings', id: place.id }, { t })
          m.setFeatureState({ source: 'lit-glow', id: place.id }, { t })
          applied.set(place.id, t)
        }
        const chip = markers.get(place.id)
        // A chip arrives once its building has lit (the app names lit roofs only), nearest first.
        const shown = span(t, 0.7, 1)
        if (!chip || shown <= 0) continue
        fades.set(place.id, shown)
        const at = m.project(chip.marker.getLngLat())
        candidates.push({ item: place.id, box: chipBox([at.x, at.y], lift(chip.top), chip.size) })
      }
      candidates.sort((a, b) => order.indexOf(a.item) - order.indexOf(b.item))
      // The app's own rule (`pickChips`): wholly inside the map you can see, clear of each other, at most MAP_THEME.chip.max.
      const zone = { left: SPACE.sm, right: SCREEN.width - SPACE.sm, top: TOP_CHROME + CREDIT_LINE, bottom: drawerTop.get() - SPACE.sm }
      const kept = new Set(pickChips(candidates, zone, [], MAP_THEME.chip.max))
      for (const [id, chip] of markers) {
        const shown = kept.has(id) ? fades.get(id) ?? 0 : 0
        chip.el.style.opacity = String(shown)
        chip.el.style.visibility = shown > 0 ? 'visible' : 'hidden'
        chip.el.tabIndex = shown > 0.5 ? 0 : -1
        chip.el.classList.toggle('is-selected', sel === id)
        if (shown > 0) chip.marker.setOffset([0, -lift(chip.top)])
      }
      if (pinKind !== seg) {
        pinKind = seg
        const kind = seg === 'events' ? 'event' : 'venue'
        m.setFilter('pin-glow', ['==', ['get', 'kind'], kind])
        m.setFilter('pin-dot', ['==', ['get', 'kind'], kind])
      }
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply)
    }
    api.current = { apply: schedule }

    /** At the final view, find each pin's building, move the pin onto its roof, and build the lit copy. */
    const light = () => {
      for (const place of PLACES) {
        const b = buildingAt(m, place.at)
        const at = b ? (centroid(b.rings[0]) as [number, number]) : place.at
        lit.set(place.id, {
          id: place.id,
          kind: place.kind,
          live: place.live,
          at,
          building: b ? { key: footprintKey(b.rings), footprint: b.rings, featureId: null, height: b.height, base: b.base } : null,
        })
      }
      const bands = [...lit.values()].flatMap((lp) => bandsFor(lp).map((f) => ({ ...f, properties: { ...f.properties, top: topOfM(lp) } })))
      const glows = [...lit.values()].map(glowFor)
      ;(m.getSource('lit-buildings') as GeoJSONSource).setData({ type: 'FeatureCollection', features: bands } as GeoJSON.FeatureCollection)
      ;(m.getSource('lit-glow') as GeoJSONSource).setData({ type: 'FeatureCollection', features: glows } as GeoJSON.FeatureCollection)
      ;(m.getSource('pins') as GeoJSONSource).setData({
        type: 'FeatureCollection',
        features: [...lit.values()].map((lp) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: lp.at },
          properties: { id: lp.id, kind: lp.kind, glow: 2, color: MAP_THEME.pin[lp.kind][lp.live ? 'live' : 'later'] },
        })),
      } as GeoJSON.FeatureCollection)
      for (const place of PLACES) {
        const lp = lit.get(place.id)!
        const chipEl = chipElement(place, (id) => onSelect(id))
        chipEl.style.visibility = 'hidden'
        const marker = new Marker({ element: chipEl, anchor: 'bottom' }).setLngLat(lp.at).addTo(m)
        markers.set(place.id, { marker, el: chipEl, top: topOfM(lp), size: { width: 0, height: 0 } })
      }
      // Measured once, not per frame: reading a size after a style write forces a layout every frame.
      for (const chip of markers.values()) chip.size = { width: chip.el.offsetWidth, height: chip.el.offsetHeight }
      orderFor_ = null
    }

    m.on('load', () => {
      m.setLight({ ...MAP_THEME.light, position: [...MAP_THEME.light.position] } as LightSpecification)
      // Settle at the final view first: the buildings to light are queried where they will be seen.
      m.jumpTo({ center: CENTRE, ...TO, padding: { top: TOP_CHROME, bottom: SCREEN.height - drawerTop.get(), left: 0, right: 0 } })
      m.once('idle', () => {
        if (disposed) return
        light()
        apply()
        m.once('idle', () => !disposed && onReady())
      })
    })

    // A lit roof tapped: the place it stands for (the chip is the main target).
    const onClick = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect()
      const scale = rect.width / el.offsetWidth || 1
      const point: [number, number] = [(e.clientX - rect.left) / scale, (e.clientY - rect.top) / scale]
      const hit = m.queryRenderedFeatures(point, { layers: ['lit-buildings'] })[0]
      const id = hit?.properties?.id
      if (typeof id === 'string' && (applied.get(id) ?? 0) > 0.5) onSelect(id)
    }
    el.addEventListener('click', onClick)
    const unsubs = [progress.on('change', schedule), drawerTop.on('change', schedule)]
    // Off screen, the map draws nothing: no scroll events reach it, and maplibre only renders on change.
    return () => {
      disposed = true
      unsubs.forEach((u) => u())
      el.removeEventListener('click', onClick)
      cancelAnimationFrame(frame)
      m.remove()
    }
    // The map is made once; the props it reads per frame live in `state`.
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // A segment switch or a selection redraws the lit set and the chips.
  useEffect(() => api.current?.apply(), [segment, selected, reduced])

  return <div ref={container} className="lp-map" />
}
