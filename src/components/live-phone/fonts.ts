/*
 * The app's faces, from their CDNs (never self-hosted): Satoshi from Fontshare,
 * and Geist Mono for times, labels and numbers. Added to the page the first
 * time a phone mounts, so a site's first load never waits on them.
 */
import { useEffect } from 'react'

const FONTS = [
  'https://api.fontshare.com/v2/css?f[]=satoshi@400,500,600,700,800&display=swap',
  'https://fonts.googleapis.com/css2?family=Geist+Mono:wght@500;700&display=swap',
]

export function useCdnFonts() {
  useEffect(() => {
    for (const href of FONTS) {
      if (document.querySelector(`link[href="${href}"]`)) continue
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = href
      document.head.appendChild(link)
    }
  }, [])
}
