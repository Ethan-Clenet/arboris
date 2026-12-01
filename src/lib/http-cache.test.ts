import { describe, expect, it } from 'vitest'
import {
  HTML_S_MAXAGE,
  HTML_SWR,
  PRIVATE_NO_STORE,
  PUBLIC_HTML_CACHE_CONTROL,
  PUBLIC_ZIP_CACHE_CONTROL,
  ZIP_S_MAXAGE,
  privateNoStoreHeaders,
  publicHtmlCacheHeaders,
  publicZipCacheHeaders,
} from './http-cache'

describe('publicHtmlCacheHeaders', () => {
  it('pose s-maxage d’au moins 24 h et stale-while-revalidate pour le CDN', () => {
    expect(HTML_S_MAXAGE).toBeGreaterThanOrEqual(86_400)
    const headers = publicHtmlCacheHeaders()
    expect(PUBLIC_HTML_CACHE_CONTROL).toContain(`s-maxage=${HTML_S_MAXAGE}`)
    expect(PUBLIC_HTML_CACHE_CONTROL).toContain(`stale-while-revalidate=${HTML_SWR}`)
    expect(headers['Cache-Control']).toBe(PUBLIC_HTML_CACHE_CONTROL)
    expect(headers['CDN-Cache-Control']).toBe(PUBLIC_HTML_CACHE_CONTROL)
    expect(headers['Vercel-CDN-Cache-Control']).toBe(PUBLIC_HTML_CACHE_CONTROL)
  })

  it('ne cache jamais les réponses privées, y compris sur le CDN', () => {
    const headers = privateNoStoreHeaders()
    expect(headers['Cache-Control']).toBe(PRIVATE_NO_STORE)
    expect(headers['CDN-Cache-Control']).toBe(PRIVATE_NO_STORE)
    expect(headers['Vercel-CDN-Cache-Control']).toBe(PRIVATE_NO_STORE)
    expect(PRIVATE_NO_STORE).toContain('no-store')
  })
})

describe('publicZipCacheHeaders', () => {
  it('met un cache CDN long sur les ZIP CLI', () => {
    expect(ZIP_S_MAXAGE).toBeGreaterThanOrEqual(86_400)
    expect(PUBLIC_ZIP_CACHE_CONTROL).toContain(`s-maxage=${ZIP_S_MAXAGE}`)
    expect(PUBLIC_ZIP_CACHE_CONTROL).toContain('stale-while-revalidate=')
    const headers = publicZipCacheHeaders()
    expect(headers['Cache-Control']).toBe(PUBLIC_ZIP_CACHE_CONTROL)
    expect(headers['CDN-Cache-Control']).toBe(PUBLIC_ZIP_CACHE_CONTROL)
    expect(headers['Vercel-CDN-Cache-Control']).toBe(PUBLIC_ZIP_CACHE_CONTROL)
  })
})
