import { beforeEach, describe, expect, it } from 'vitest'
import { buildCatalogManifest, type CatalogManifest } from '#/lib/catalog-manifest'
import {
  CATALOG_TTL_MS,
  invalidateCatalogCache,
  loadCatalog,
  loadCollection,
  loadCommand,
  loadCommandsIndex,
  loadCollectionsIndex,
  loadHomeCatalog,
  loadSkill,
  loadSkillPageContext,
  loadSkillsListPage,
  setCatalogManifestOverride,
} from './catalog.server'
import type { SkillSeed } from '../../prisma/catalog-data'

const category = {
  id: 'security',
  labelFr: 'Sécu',
  labelEn: 'Sec',
  color: '#0D9488',
  icon: 'shield',
}

function skillSeed(over: Partial<SkillSeed> & { id: string }): SkillSeed {
  return {
    cat: 'security',
    icon: 'shield-check',
    score: 90,
    securityRecommendation: 'SAFE',
    scannedAt: '2026-01-01T00:00:00.000Z',
    publisher: 'ECC',
    stacks: ['ts'],
    tech: ['ts'],
    compat: ['Cursor'],
    tag: { fr: 'Garde', en: 'Guard' },
    act: { fr: 'filtre', en: 'filters' },
    does: { fr: ['a'], en: ['a'] },
    triggers: { fr: ['b'], en: ['b'] },
    securityReportJson: null,
    ...over,
  }
}

function manifestFromSkills(skills: SkillSeed[]): CatalogManifest {
  return buildCatalogManifest({
    generatedAt: '2026-01-02T00:00:00.000Z',
    categories: [category],
    stacks: [
      {
        id: 'ts',
        label: 'TypeScript',
        icon: 'code',
        color: '#3178C6',
        briefFr: 'ts',
        briefEn: 'ts',
      },
    ],
    skills,
    commands: [
      {
        id: 'commit',
        description: { fr: 'c', en: 'c' },
        preview: 'p',
        compat: ['Cursor'],
        skillIds: [],
      },
    ],
    collections: [
      {
        id: 'sonar',
        icon: 'broadcast',
        color: '#0D9488',
        labelFr: 'Sonar',
        labelEn: 'Sonar',
        briefFr: 'b',
        briefEn: 'b',
        kind: 'pack',
        skillIds: skills[0] ? [skills[0].id] : [],
        commandIds: ['commit', 'sonar'],
        sort: 0,
      },
    ],
  })
}

beforeEach(() => {
  invalidateCatalogCache()
  setCatalogManifestOverride(null)
})

describe('loadCatalog', () => {
  it('utilise un TTL mémoire de 20 minutes', () => {
    expect(CATALOG_TTL_MS).toBe(1_200_000)
  })

  it('assemble le catalogue depuis le manifest et met en cache', async () => {
    setCatalogManifestOverride(manifestFromSkills([skillSeed({ id: 'gateguard' })]))
    const catalog = await loadCatalog()
    expect(catalog.skills[0]).toMatchObject({ id: 'gateguard', tech: ['ts'], stacks: ['ts'] })
    expect(catalog.categories[0]?.id).toBe('security')
    expect(catalog.commands.length).toBeGreaterThan(0)

    const again = await loadCatalog()
    expect(again).toBe(catalog)
  })
})

describe('loadHomeCatalog', () => {
  it('retourne un payload réduit (pas tout le catalogue)', async () => {
    setCatalogManifestOverride(manifestFromSkills([skillSeed({ id: 'gateguard' })]))
    const home = await loadHomeCatalog()
    expect(home.skillTotal).toBe(1)
    expect(home.popular).toHaveLength(1)
    expect(home.trending).toHaveLength(1)
    expect(home.recent).toHaveLength(1)
    expect(home.popular[0]?.stackCount).toBe(1)
    expect(home.popular[0]).not.toHaveProperty('tag')
    expect(home.categories[0]?.id).toBe('security')
    expect(home.collections.length).toBeGreaterThan(0)
  })

  it('n’expose que des skills indexables (pas de slug vendor __)', async () => {
    setCatalogManifestOverride(
      manifestFromSkills([
        skillSeed({
          id: 'abandonment-analysis__microsoft-aibast-agents-library__solutions-x-aaaaaaaaaaaa',
          publisher: 'Microsoft',
          score: 100,
        }),
        skillSeed({ id: 'n8n-patterns', publisher: 'Community', score: 90 }),
        skillSeed({ id: 'gateguard' }),
      ]),
    )
    const home = await loadHomeCatalog()
    expect(home.popular.map((s) => s.id)).toEqual(['gateguard'])
    expect(home.popular[0]?.title).toBe('Gateguard')
  })
})

describe('loadSkill', () => {
  it('détaille un skill ou null', async () => {
    setCatalogManifestOverride(
      manifestFromSkills([
        skillSeed({
          id: 'gateguard',
          does: { fr: ['a'], en: ['a'] },
          triggers: { fr: [], en: [] },
        }),
      ]),
    )
    const skill = await loadSkill('gateguard')
    expect(skill).toMatchObject({ id: 'gateguard', does: { fr: ['a'] }, triggers: { fr: [] } })
    expect(await loadSkill('missing')).toBeNull()
  })
})

describe('loadCommand / loadCollection', () => {
  it('résout une commande embarquée', async () => {
    const cmd = await loadCommand('commit')
    expect(cmd?.id).toBe('commit')
  })

  it('assemble une collection depuis le manifest', async () => {
    setCatalogManifestOverride(manifestFromSkills([skillSeed({ id: 'gateguard' })]))
    const col = await loadCollection('sonar')
    expect(col).toMatchObject({ id: 'sonar', skillIds: ['gateguard'] })
    expect(col?.commands.some((c) => c.id === 'commit')).toBe(true)
    expect(await loadCollection('__nope__')).toBeNull()
  })
})

describe('loadSkillPageContext', () => {
  it('retourne null ou assemble catégorie + skills liés', async () => {
    setCatalogManifestOverride(manifestFromSkills([skillSeed({ id: 'gateguard' })]))
    expect(await loadSkillPageContext('missing')).toBeNull()

    setCatalogManifestOverride(
      manifestFromSkills([
        skillSeed({ id: 'gateguard' }),
        skillSeed({ id: 'safety-guard' }),
        skillSeed({ id: 'other', cat: 'ops' }),
      ]),
    )
    const ctx = await loadSkillPageContext('gateguard')
    expect(ctx?.category?.id).toBe('security')
    expect(ctx?.related.map((s) => s.id)).toEqual(['safety-guard', 'other'])
  })
})

describe('loadSkillsListPage / index légers', () => {
  function mockFullCatalog(skillCount: number) {
    const skills = Array.from({ length: skillCount }, (_, i) =>
      skillSeed({
        id: `skill-${String(i).padStart(3, '0')}`,
        score: 100 - i,
      }),
    )
    setCatalogManifestOverride(manifestFromSkills(skills))
  }

  it('ne sérialise que 40 skills et des facettes', async () => {
    mockFullCatalog(45)
    const page = await loadSkillsListPage({})
    expect(page.skills).toHaveLength(40)
    expect(page.total).toBe(45)
    expect(page.totalUnfiltered).toBe(45)
    expect(page.pageCount).toBe(2)
    expect(page.path).toBe('/skills')
    expect(page.skills[0]).not.toHaveProperty('act')
    expect(JSON.stringify(page).length).toBeLessThan(80_000)

    const page2 = await loadSkillsListPage({ page: 2 })
    expect(page2.skills).toHaveLength(5)
    expect(page2.path).toBe('/skills?page=2')
  })

  it('filtre côté serveur sans renvoyer tout le catalogue', async () => {
    mockFullCatalog(3)
    const page = await loadSkillsListPage({ q: 'skill-001' })
    expect(page.total).toBe(1)
    expect(page.skills[0]?.id).toBe('skill-001')
  })

  it('charge commandes et collections sans skills', async () => {
    mockFullCatalog(12)
    const commands = await loadCommandsIndex()
    const collections = await loadCollectionsIndex()
    expect(commands.commands.length).toBeGreaterThan(0)
    expect(commands).not.toHaveProperty('skills')
    expect(collections.collections.length).toBeGreaterThan(0)
    expect(collections).not.toHaveProperty('skills')
  })
})
