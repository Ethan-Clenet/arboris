import { describe, expect, it } from 'vitest'
import type { Catalog, SkillDetail } from './catalog'
import {
  buildGetSkillResult,
  getCollection,
  listCollections,
  parseSkillLicense,
  recommendSkills,
  searchSkills,
} from './mcp-catalog'

function catalog(): Catalog {
  return {
    categories: [
      { id: 'security', label: { fr: 'Sécu', en: 'Sec' }, color: '#0D9488', icon: 'shield' },
      { id: 'frontend', label: { fr: 'Front', en: 'Front' }, color: '#38BDF8', icon: 'atom' },
    ],
    stacks: [
      {
        id: 'react',
        label: 'React',
        icon: 'atom',
        color: '#38BDF8',
        brief: { fr: 'UI', en: 'UI' },
        skillIds: ['react-patterns'],
      },
      {
        id: 'ts',
        label: 'TypeScript',
        icon: 'file-ts',
        color: '#3178C6',
        brief: { fr: 'JS typé', en: 'Typed JS' },
        skillIds: ['react-patterns', 'gateguard'],
      },
      {
        id: 'prisma',
        label: 'Prisma',
        icon: 'diamonds-four',
        color: '#2D3748',
        brief: { fr: 'ORM', en: 'ORM' },
        skillIds: ['prisma-patterns'],
      },
    ],
    skills: [
      {
        id: 'gateguard',
        title: 'Gateguard',
        categoryId: 'security',
        icon: 'shield',
        score: 90,
        securityRecommendation: 'SAFE',
        scannedAt: null,
        publisher: 'Arboris',
        tech: ['security', 'guard'],
        compat: ['Cursor'],
        stacks: ['ts'],
        tag: { fr: 'Garde runtime', en: 'Runtime guard' },
        act: { fr: 'filtre', en: 'filters' },
      },
      {
        id: 'react-patterns',
        title: 'React patterns',
        categoryId: 'frontend',
        icon: 'atom',
        score: 80,
        securityRecommendation: 'SAFE',
        scannedAt: null,
        publisher: 'Arboris',
        tech: ['react', 'hooks'],
        compat: ['Cursor', 'Claude'],
        stacks: ['react', 'ts'],
        tag: { fr: 'Hooks React', en: 'React hooks' },
        act: { fr: 'guide', en: 'guides' },
      },
      {
        id: 'prisma-patterns',
        title: 'Prisma patterns',
        categoryId: 'frontend',
        icon: 'database',
        score: 70,
        securityRecommendation: 'SAFE',
        scannedAt: null,
        publisher: 'Arboris',
        tech: ['prisma', 'sql'],
        compat: ['Cursor'],
        stacks: ['prisma', 'ts'],
        tag: { fr: 'ORM Prisma', en: 'Prisma ORM' },
        act: { fr: 'modèle', en: 'models' },
      },
    ],
    commands: [],
    collections: [
      {
        id: 'sonar',
        icon: 'broadcast',
        color: '#0D9488',
        kind: 'pack',
        label: { fr: 'Sonar', en: 'Sonar' },
        brief: { fr: 'Pack garde', en: 'Guard pack' },
        skillIds: ['gateguard'],
        commandIds: ['sonar'],
      },
      {
        id: 'react-ts-starter',
        icon: 'atom',
        color: '#38BDF8',
        kind: 'pack',
        label: { fr: 'React TS', en: 'React TS' },
        brief: { fr: 'Starter React', en: 'React starter' },
        skillIds: ['react-patterns'],
        commandIds: [],
      },
    ],
    compatOrder: ['Cursor', 'Claude'],
  }
}

const detail = (id: string): SkillDetail => {
  const summary = catalog().skills.find((skill) => skill.id === id)
  if (!summary) throw new Error(id)
  return {
    ...summary,
    does: { fr: ['a'], en: ['a'] },
    triggers: { fr: ['b'], en: ['b'] },
    securityReport: null,
  }
}

describe('searchSkills', () => {
  it('filtre par texte libre et borne la limite', () => {
    const result = searchSkills(catalog(), { query: 'garde', limit: 1 })
    expect(result.total).toBe(1)
    expect(result.skills).toHaveLength(1)
    expect(result.skills[0]?.id).toBe('gateguard')
    expect(result.skills[0]).not.toHaveProperty('act')
    expect(result.skills[0]?.tag).toBe('Garde runtime')
  })

  it('filtre par collection et tags', () => {
    const byCollection = searchSkills(catalog(), { collection: 'sonar' })
    expect(byCollection.skills.map((s) => s.id)).toEqual(['gateguard'])

    const byTag = searchSkills(catalog(), { tags: ['hooks'] })
    expect(byTag.skills.map((s) => s.id)).toEqual(['react-patterns'])
  })

  it('plafonne limit à 20', () => {
    const result = searchSkills(catalog(), { limit: 999 })
    expect(result.skills.length).toBeLessThanOrEqual(20)
    expect(result.skills.length).toBe(3)
  })
})

describe('recommendSkills', () => {
  it('réutilise les alias CLI (react, ts) depuis une stack libre', () => {
    const result = recommendSkills(catalog(), { stack: 'React' })
    expect(result.stacks).toContain('react')
    expect(result.skills.some((s) => s.id === 'react-patterns')).toBe(true)
  })

  it('détecte une stack depuis un package.json collé', () => {
    const result = recommendSkills(catalog(), {
      packageJson: JSON.stringify({
        dependencies: { react: '19.0.0', typescript: '5.0.0' },
      }),
    })
    expect(result.stacks).toEqual(expect.arrayContaining(['react', 'ts']))
    expect(result.skills[0]?.id).toBe('react-patterns')
  })

  it('retourne une liste vide si aucune stack n’est reconnue', () => {
    const result = recommendSkills(catalog(), { stack: 'cobol' })
    expect(result.stacks).toEqual([])
    expect(result.skills).toEqual([])
  })
})

describe('listCollections / getCollection', () => {
  it('liste les collections de façon compacte', () => {
    const result = listCollections(catalog())
    expect(result.collections).toHaveLength(2)
    expect(result.collections[0]).toMatchObject({
      id: 'sonar',
      label: 'Sonar',
      skillCount: 1,
      commandCount: 1,
    })
    expect(result.collections[0]).not.toHaveProperty('skillIds')
  })

  it('détaille une collection ou not_found', () => {
    const found = getCollection(catalog(), 'sonar')
    expect(found).toMatchObject({
      id: 'sonar',
      label: 'Sonar',
      skills: [{ id: 'gateguard', title: 'Gateguard' }],
    })
    expect(getCollection(catalog(), 'missing')).toEqual({ error: 'not_found', id: 'missing' })
  })
})

describe('get_skill payload', () => {
  it('extrait licence et attribution du SKILL.md', () => {
    const md = `---
name: unslop
license: CC-BY-4.0
---
# Unslop

<!-- arboris-attribution:cc-by-4.0 -->
`
    expect(parseSkillLicense(md)).toEqual({
      license: 'CC-BY-4.0',
      attribution: 'cc-by-4.0',
    })
  })

  it('assemble métadonnées compactes + source + markdown', () => {
    const result = buildGetSkillResult({
      skill: detail('gateguard'),
      skillMd: '# Gateguard\n\nfiltre',
      source: { url: 'https://github.com/example/gateguard', repo: 'example/gateguard', kind: 'upstream' },
    })
    expect(result).toMatchObject({
      id: 'gateguard',
      title: 'Gateguard',
      publisher: 'Arboris',
      source: { repo: 'example/gateguard', kind: 'upstream' },
      skillMd: '# Gateguard\n\nfiltre',
    })
    expect(result).not.toHaveProperty('does')
  })

  it('signale not_found sans skill', () => {
    expect(buildGetSkillResult({ skill: null, skillMd: null, source: null, id: 'nope' })).toEqual({
      error: 'not_found',
      id: 'nope',
    })
  })
})
