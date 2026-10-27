/*
 * The live phone's photos: the staging seed's own Unsplash pictures, self-hosted
 * by scripts/fetch-photos.mjs under /live-phone/photos/ (never hotlinked).
 *
 * People are shown the way the app shows them: anonymous, a softly blurred photo
 * under a pseudonym (`profiles.blur_photo`), pre-blurred once rather than by CSS
 * every frame; shown (after a reveal, or you), the same photo sharp.
 */
import { creatureFor, CREATURE_GLYPHS, CREATURE_MASS_DX } from './app-source/creatures'
import { ICON, PALETTE_GLYPH } from './app-source/tokens'

const BASE = '/live-phone/photos'

export type CoverKey = 'jazz' | 'boardgames' | 'comedy' | 'vinyl' | 'film' | 'brewery' | 'cafe' | 'listeningbar' | 'longtable'
export type PortraitKey = 'you' | 'mira' | 'cosmic' | 'otter' | 'amber' | 'owl' | 'koala'

/** Who is behind each pseudonym in the demo (invented people, real stock portraits). */
export const PORTRAIT_OF: Record<string, PortraitKey> = {
  'Cosmic Panda': 'cosmic',
  'Silent Otter': 'otter',
  'Amber Fox': 'amber',
  'Velvet Heron': 'mira',
  'Lunar Owl': 'owl',
  'Swift Koala': 'koala',
  'Golden Lynx': 'you',
}

/** An event's or a place's cover, filling its (positioned, clipped) box. `thumb` for boxes up to about 80 pt. */
export function Cover({ k, thumb = false }: { k: CoverKey; thumb?: boolean }) {
  if (thumb) return <img className="lp-cover" src={`${BASE}/${k}-160.webp`} alt="" width={160} height={160} loading="lazy" decoding="async" />
  return (
    <picture>
      <source type="image/avif" srcSet={`${BASE}/${k}-640.avif`} />
      <img className="lp-cover" src={`${BASE}/${k}-640.webp`} alt="" width={640} height={640} loading="lazy" decoding="async" />
    </picture>
  )
}

/**
 * A person's disc. `shown`: the photo sharp (you, or somebody revealed to you);
 * otherwise blurred, as the app shows an anonymous face. `badge`: their
 * pseudonym's creature, small, on the blurred photo.
 */
export function Person({ who, size, shown = false, badge = false }: { who: string; size: number; shown?: boolean; badge?: boolean }) {
  const key = PORTRAIT_OF[who] ?? (who as PortraitKey)
  const { glyph } = creatureFor(who)
  const b = Math.round(size * 0.42)
  return (
    <span className="lp-person" style={{ width: size, height: size }} aria-hidden="true">
      {shown ? (
        <picture>
          <source type="image/avif" srcSet={`${BASE}/${key}-192.avif`} />
          <img src={`${BASE}/${key}-192.webp`} alt="" width={192} height={192} loading="lazy" decoding="async" />
        </picture>
      ) : (
        <img src={`${BASE}/${key}-blur-128.webp`} alt="" width={128} height={128} loading="lazy" decoding="async" />
      )}
      {badge && !shown ? (
        <svg className="lp-person-badge" width={b} height={b} viewBox="0 0 48 48">
          <circle cx={24} cy={24} r={24} fill="rgba(13,12,12,0.72)" />
          <path d={CREATURE_GLYPHS[glyph]} transform={`translate(${12 + CREATURE_MASS_DX[glyph]} 12)`} fill="none" stroke={PALETTE_GLYPH.creature} strokeWidth={ICON.stroke * 1.4} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : null}
    </span>
  )
}
