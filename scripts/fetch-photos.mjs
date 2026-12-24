#!/usr/bin/env node
/*
 * Downloads the live phone's photos once from Unsplash (the same ones the
 * staging seed uses: blendn-admin scripts/seed-blr-photos.json and
 * seed-blr-portraits.json) and writes self-hosted, optimised copies to
 * public/live-phone/photos/. Never hotlinked at runtime.
 *
 *   covers:    <key>-640.{avif,webp} (cards, the Tonight card) and <key>-160.webp (thumbnails)
 *   portraits: <key>-192.{avif,webp} sharp, <key>-blur-128.webp pre-blurred (anonymous)
 *
 * Needs ffmpeg (with libsvtav1) and cwebp. Unsplash licence: free for commercial use.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = process.env.OUT_DIR ?? join(HERE, '..', 'public', 'live-phone', 'photos')
const RAW = '/tmp/lp-photos/raw'
mkdirSync(OUT, { recursive: true })
mkdirSync(RAW, { recursive: true })

export const COVERS = {
  jazz: { id: 'photo-1783496116757-cf1fd14a4621', alt: 'Jazz trio with guitar, double bass and piano playing inside a restaurant' },
  boardgames: { id: 'photo-1715860738421-b30b98f8614f', alt: 'Friends playing a board game with drinks at an outdoor cafe' },
  comedy: { id: 'photo-1728674115193-6febdf9fe365', alt: 'Comedian gesturing with a microphone in front of a red curtain' },
  vinyl: { id: 'photo-1730818203797-897b2838105a', alt: 'DJ mixing under purple club lights' },
  film: { id: 'photo-1721733258290-cac1a9204564', alt: 'People on blankets watching an outdoor screen on a lawn at dusk' },
  brewery: { id: 'photo-1584225065152-4a1454aa3d4e', alt: 'Beer being poured from a row of chrome taps' },
  cafe: { id: 'photo-1558996338-294a904a1815', alt: 'Pour-over brewers and cupping bowls lined up at a coffee bar' },
  listeningbar: { id: 'photo-1770021601385-af0bf0136762', alt: 'A rooftop bar overlooking city lights at dusk' },
  longtable: { id: 'photo-1574966739987-65e38db0f7ce', alt: 'Long table set with glasses and menus for an intimate dinner' },
}

export const PORTRAITS = {
  you: { id: 'photo-1607081692251-d689f1b9af84', alt: 'Man around 30 smiling up, rust jacket, leafy street' },
  mira: { id: 'photo-1760552069633-c05f246a5d8c', alt: 'Woman around 25, soft smile, dark top, autumn bokeh outdoors' },
  cosmic: { id: 'photo-1749700332031-cf99864959ea', alt: 'Woman around 30 laughing, blue glasses, dark casual top' },
  otter: { id: 'photo-1697517529954-b6845f3245a0', alt: 'Man around 25 in aviator glasses and a white shirt' },
  amber: { id: 'photo-1624610261655-777af2f586d7', alt: 'Woman around 23 with braids and a leather jacket, smiling' },
  owl: { id: 'photo-1762709412743-3395ed866302', alt: 'Man around 25 smiling, patterned shirt, dappled sunlight' },
  koala: { id: 'photo-1596215143922-eedeaba0d91c', alt: 'Woman around 26 with curly hair and freckles, green backdrop' },
}

const sh = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'] })
const get = (id, face) => {
  const file = join(RAW, `${id}.jpg`)
  if (!existsSync(file)) {
    const url = `https://images.unsplash.com/${id}?w=1200&h=1200&fit=crop${face ? '&crop=faces' : ''}&q=85&fm=jpg`
    sh('curl', ['-sSfL', '-o', file, url])
  }
  return file
}
const avif = (src, vf, out) => sh('ffmpeg', ['-loglevel', 'error', '-y', '-i', src, '-vf', vf, '-frames:v', '1', '-c:v', 'libsvtav1', '-crf', '38', '-pix_fmt', 'yuv420p', out])
const webp = (src, vf, out, q) => {
  const png = `${out}.png`
  sh('ffmpeg', ['-loglevel', 'error', '-y', '-i', src, '-vf', vf, '-frames:v', '1', png])
  sh('cwebp', ['-quiet', '-q', String(q), png, '-o', out])
  sh('rm', [png])
}
const square = (n) => `crop='min(iw,ih)':'min(iw,ih)',scale=${n}:${n}:flags=lanczos`

for (const [key, p] of Object.entries(COVERS)) {
  const src = get(p.id, false)
  avif(src, square(640), join(OUT, `${key}-640.avif`))
  webp(src, square(640), join(OUT, `${key}-640.webp`), 72)
  webp(src, square(160), join(OUT, `${key}-160.webp`), 72)
}
for (const [key, p] of Object.entries(PORTRAITS)) {
  const src = get(p.id, true)
  avif(src, square(192), join(OUT, `${key}-192.avif`))
  webp(src, square(192), join(OUT, `${key}-192.webp`), 78)
  // Anonymous: the same photo, softly blurred and a touch more saturated, rendered once here rather than by CSS per frame.
  webp(src, `${square(128)},gblur=sigma=7,eq=saturation=1.18`, join(OUT, `${key}-blur-128.webp`), 70)
}
writeFileSync(join(OUT, 'SOURCES.json'), JSON.stringify({ licence: 'Unsplash License (https://unsplash.com/license)', covers: COVERS, portraits: PORTRAITS }, null, 2) + '\n')
console.log('photos written to', OUT)
