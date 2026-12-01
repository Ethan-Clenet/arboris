import { beforeEach, describe, expect, it } from 'vitest'
import { buildCatalogManifest } from '#/lib/catalog-manifest'
import { invalidateCatalogCache, setCatalogManifestOverride } from './catalog.server'
import { collectionSitemapUrls, skillSitemapUrls } from './sitemap.server'

beforeEach(() => {
  invalidateCatalogCache()
  setCatalogManifestOverride(null)
})

describe('skillSitemapUrls', () => {
  it('n’inclut que les fiches indexables, avec lastmod du manifest', async () => {
    setCatalogManifestOverride(
      buildCatalogManifest({
        generatedAt: '2026-08-01T00:00:00.000Z',
        categories: [],
        stacks: [],
        collections: [],
        commands: [],
        skills: [
          {
            id: 'fastapi-patterns',
            cat: 'backend',
            icon: 'lightning',
            score: 90,
            publisher: 'FastAPI',
            scannedAt: '2026-08-01T00:00:00.000Z',
            stacks: [],
            tech: [],
            compat: [],
            tag: { fr: 'a', en: 'a' },
            act: { fr: 'a', en: 'a' },
            does: { fr: [], en: [] },
            triggers: { fr: [], en: [] },
          },
          {
            id: 'community-thing',
            cat: 'backend',
            icon: 'lightning',
            score: 90,
            publisher: 'Community',
            scannedAt: '2026-08-02T00:00:00.000Z',
            stacks: [],
            tech: [],
            compat: [],
            tag: { fr: 'a', en: 'a' },
            act: { fr: 'a', en: 'a' },
            does: { fr: [], en: [] },
            triggers: { fr: [], en: [] },
          },
          {
            id: 'hashed__microsoft-foo__path-aaaaaaaaaaaa',
            cat: 'backend',
            icon: 'lightning',
            score: 100,
            publisher: 'Microsoft',
            scannedAt: '2026-08-03T00:00:00.000Z',
            stacks: [],
            tech: [],
            compat: [],
            tag: { fr: 'a', en: 'a' },
            act: { fr: 'a', en: 'a' },
            does: { fr: [], en: [] },
            triggers: { fr: [], en: [] },
          },
        ],
      }),
    )

    const urls = await skillSitemapUrls()
    expect(urls.map((u) => u.path)).toEqual(['/skills/fastapi-patterns'])
    expect(urls[0]?.lastmod).toBe('2026-08-01')
  })

  it('reste vide s’il n’y a aucun skill indexable', async () => {
    setCatalogManifestOverride(
      buildCatalogManifest({
        generatedAt: '2026-08-01T00:00:00.000Z',
        categories: [],
        stacks: [],
        collections: [],
        commands: [],
        skills: [],
      }),
    )
    await expect(skillSitemapUrls()).resolves.toEqual([])
  })
})

describe('collectionSitemapUrls', () => {
  it('liste les collections du manifest', async () => {
    setCatalogManifestOverride(
      buildCatalogManifest({
        generatedAt: '2026-07-15T00:00:00.000Z',
        categories: [],
        stacks: [],
        skills: [],
        commands: [],
        collections: [
          {
            id: 'sonar',
            icon: 'broadcast',
            color: '#0D9488',
            kind: 'pack',
            labelFr: 'Sonar',
            labelEn: 'Sonar',
            briefFr: 'b',
            briefEn: 'b',
            skillIds: [],
            commandIds: [],
            sort: 0,
          },
        ],
      }),
    )
    const urls = await collectionSitemapUrls()
    expect(urls).toEqual([
      expect.objectContaining({ path: '/collections/sonar' }),
    ])
  })

  it('retombe sur le seed si le manifest n’a pas de collections', async () => {
    setCatalogManifestOverride(
      buildCatalogManifest({
        generatedAt: '2026-07-15T00:00:00.000Z',
        categories: [],
        stacks: [],
        skills: [],
        commands: [],
        collections: [],
      }),
    )
    const urls = await collectionSitemapUrls()
    expect(urls.length).toBeGreaterThan(0)
    expect(urls.every((u) => u.path.startsWith('/collections/'))).toBe(true)
  })
})
