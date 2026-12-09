import { describe, expect, it } from 'vitest'
import { robotsDocument } from './robots'
import { SITE_URL } from './site'

describe('robotsDocument', () => {
  it('déclare un seul sitemap index', () => {
    const body = robotsDocument(SITE_URL)
    expect(body).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`)
    expect(body).not.toContain('sitemap_index.xml')
    expect(body.match(/^Sitemap:/gm)?.length).toBe(1)
  })

  it('autorise Googlebot sur le site et bloque CLI / ids hashés / scrapers', () => {
    const body = robotsDocument(SITE_URL)
    expect(body).toContain('User-agent: Googlebot')
    expect(body).toContain('Allow: /')
    expect(body).toContain('Disallow: /cli/')
    expect(body).toContain('Allow: /mcp-docs')
    expect(body).toContain('Disallow: /mcp')
    expect(body).toContain('Disallow: /skills/*__*')
    expect(body).toContain('User-agent: GPTBot')
    expect(body).toContain('User-agent: Bytespider')
    expect(body).toMatch(/User-agent: GPTBot\nDisallow: \//)
  })
})
