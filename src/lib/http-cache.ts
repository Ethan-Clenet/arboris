/** Cache CDN façon ISR pour le HTML public (identique pour tous les visiteurs). */

export const HTML_S_MAXAGE = 86_400
export const HTML_SWR = 604_800

/** Navigateur : revalider. CDN Vercel : 24 h frais, 7 j stale-while-revalidate. */
export const PUBLIC_HTML_CACHE_CONTROL = `public, max-age=0, s-maxage=${HTML_S_MAXAGE}, stale-while-revalidate=${HTML_SWR}`

export const PRIVATE_NO_STORE = 'private, no-store'

/** ZIP CLI : navigateur 5 min, CDN 24 h + 7 j SWR. */
export const ZIP_MAX_AGE = 300
export const ZIP_S_MAXAGE = 86_400
export const ZIP_SWR = 604_800
export const PUBLIC_ZIP_CACHE_CONTROL = `public, max-age=${ZIP_MAX_AGE}, s-maxage=${ZIP_S_MAXAGE}, stale-while-revalidate=${ZIP_SWR}`

/** Manifest / SKILL.md statiques servis par le CDN. */
export const PUBLIC_CATALOG_CACHE_CONTROL = `public, max-age=${HTML_S_MAXAGE}, s-maxage=${HTML_S_MAXAGE}, stale-while-revalidate=${HTML_SWR}`

/**
 * `CDN-Cache-Control` / `Vercel-CDN-Cache-Control` : Vercel ne « mange » pas
 * `s-maxage` du `Cache-Control` client, donc l’en-tête reste mesurable.
 */
export function publicHtmlCacheHeaders(): Record<string, string> {
  return {
    'Cache-Control': PUBLIC_HTML_CACHE_CONTROL,
    'CDN-Cache-Control': PUBLIC_HTML_CACHE_CONTROL,
    'Vercel-CDN-Cache-Control': PUBLIC_HTML_CACHE_CONTROL,
  }
}

export function publicZipCacheHeaders(): Record<string, string> {
  return {
    'Cache-Control': PUBLIC_ZIP_CACHE_CONTROL,
    'CDN-Cache-Control': PUBLIC_ZIP_CACHE_CONTROL,
    'Vercel-CDN-Cache-Control': PUBLIC_ZIP_CACHE_CONTROL,
  }
}

export function privateNoStoreHeaders(): Record<string, string> {
  return {
    'Cache-Control': PRIVATE_NO_STORE,
    'CDN-Cache-Control': PRIVATE_NO_STORE,
    'Vercel-CDN-Cache-Control': PRIVATE_NO_STORE,
  }
}
