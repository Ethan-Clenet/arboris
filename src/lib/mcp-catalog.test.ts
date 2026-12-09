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
        stacks: ['react', 'ts', 'angular'],
        tag: { fr: 'Hooks React', en: 'React hooks' },
        act: { fr: 'guide', en: 'guides' },
      },
      {
        id: 'prisma-patterns',
        title: 'Prisma patterns',
        categoryId: 'frontend',
        icon: 'database',
        score: 100,
        securityRecommendation: 'SAFE',
        scannedAt: null,
        publisher: 'Arboris',
        tech: ['prisma', 'sql'],
        compat: ['Cursor'],
        stacks: ['prisma', 'ts'],
        tag: { fr: 'ORM Prisma', en: 'Prisma ORM' },
        act: { fr: 'modèle', en: 'models' },
      },
      {
        id: 'next-dev-loop',
        title: 'Next dev loop',
        categoryId: 'frontend',
        icon: 'lightning',
        score: 70,
        securityRecommendation: 'SAFE',
        scannedAt: null,
        publisher: 'Arboris',
        tech: ['Next.js', 'React'],
        compat: ['Cursor'],
        stacks: ['react', 'ts'],
        tag: { fr: 'Boucle Next.js', en: 'Next.js loop' },
        act: { fr: 'guide', en: 'guides' },
      },
      {
        id: 'nextjs-turbopack',
        title: 'Next.js Turbopack',
        categoryId: 'frontend',
        icon: 'lightning',
        score: 70,
        securityRecommendation: 'SAFE',
        scannedAt: null,
        publisher: 'Arboris',
        tech: ['Next.js', 'Turbopack'],
        compat: ['Cursor'],
        stacks: ['react', 'ts'],
        tag: { fr: 'Turbopack Next', en: 'Next Turbopack' },
        act: { fr: 'accélère', en: 'speeds' },
      },
      {
        id: 'tanstack-bundle-size',
        title: 'TanStack Bundle Size',
        categoryId: 'frontend',
        icon: 'atom',
        score: 100,
        securityRecommendation: 'SAFE',
        scannedAt: null,
        publisher: 'TanStack',
        tech: ['TanStack', 'React'],
        compat: ['Cursor'],
        stacks: ['react', 'ts', 'tanstack'],
        tag: { fr: 'Bundle TanStack', en: 'TanStack bundle' },
        act: { fr: 'mesure', en: 'measures' },
      },
      {
        id: 'power-apps-skill',
        title: 'Power Apps',
        categoryId: 'frontend',
        icon: 'atom',
        score: 100,
        securityRecommendation: 'SAFE',
        scannedAt: null,
        publisher: 'Microsoft',
        tech: ['Power Apps', 'React'],
        compat: ['Cursor'],
        stacks: ['react'],
        tag: { fr: 'Power Apps', en: 'Power Apps' },
        act: { fr: 'génère', en: 'generates' },
      },
      {
        id: 'ponytail',
        title: 'Ponytail',
        categoryId: 'security',
        icon: 'scissors',
        score: 90,
        securityRecommendation: 'SAFE',
        scannedAt: null,
        publisher: 'Arboris',
        tech: [],
        compat: ['Cursor'],
        stacks: [],
        tag: { fr: 'Petit diff', en: 'Small diff' },
        act: { fr: 'réduit', en: 'shrinks' },
      },
      {
        id: 'brainstorming',
        title: 'Brainstorming',
        categoryId: 'security',
        icon: 'lightbulb',
        score: 90,
        securityRecommendation: 'SAFE',
        scannedAt: null,
        publisher: 'Arboris',
        tech: [],
        compat: ['Cursor'],
        stacks: [],
        tag: { fr: 'Clarifier le besoin', en: 'Clarify the need' },
        act: { fr: 'clarifie', en: 'clarifies' },
      },
      {
        id: 'coding-standards',
        title: 'Coding standards',
        categoryId: 'frontend',
        icon: 'code',
        score: 60,
        securityRecommendation: 'SAFE',
        scannedAt: null,
        publisher: 'Arboris',
        tech: ['JavaScript', 'TypeScript', 'React', 'Supabase'],
        compat: ['Cursor'],
        stacks: ['js', 'ts', 'react', 'supabase'],
        tag: { fr: 'Standards', en: 'Standards' },
        act: { fr: 'aligne', en: 'aligns' },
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
      {
        id: 'next-react-starter',
        icon: 'lightning',
        color: '#000000',
        kind: 'pack',
        label: { fr: 'Next.js + React', en: 'Next.js + React' },
        brief: { fr: 'Starter Next', en: 'Next starter' },
        skillIds: ['next-dev-loop', 'nextjs-turbopack', 'react-patterns', 'coding-standards'],
        commandIds: ['commit', 'ready-pr'],
      },
      {
        id: 'economie-de-tokens',
        icon: 'coins',
        color: '#CA8A04',
        kind: 'pack',
        label: { fr: 'Économie de tokens', en: 'Token economy' },
        brief: { fr: 'Moins de tokens', en: 'Fewer tokens' },
        skillIds: ['ponytail'],
        commandIds: [],
      },
      {
        id: 'methode-dev-agentique',
        icon: 'git-branch',
        color: '#2563EB',
        kind: 'pack',
        label: { fr: 'Méthode', en: 'Method' },
        brief: { fr: 'Méthode agents', en: 'Agent method' },
        skillIds: ['brainstorming'],
        commandIds: [],
      },
      {
        id: 'ship-safely',
        icon: 'shield-check',
        color: '#2E7D32',
        kind: 'pack',
        label: { fr: 'Ship safely', en: 'Ship safely' },
        brief: { fr: 'Sécu merge', en: 'Merge safety' },
        skillIds: ['gateguard'],
        commandIds: ['cve'],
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
    expect(result.total).toBeGreaterThan(0)
  })

  it('tokenise une requête multi-mots (next react typescript) sans exiger la phrase entière', () => {
    const result = searchSkills(catalog(), { query: 'next react typescript' })
    expect(result.total).toBeGreaterThan(0)
    expect(result.skills.some((s) => s.id === 'next-dev-loop' || s.id === 'react-patterns')).toBe(true)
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

  it('stack next.js n’est pas vide et priorise le pack next-react-starter', () => {
    const byAlias = recommendSkills(catalog(), { stack: 'next.js' })
    expect(byAlias.stacks).toContain('next')
    expect(byAlias.skills.length).toBeGreaterThan(0)
    expect(byAlias.skills[0]?.id).toBe('next-dev-loop')

    const byPkg = recommendSkills(catalog(), {
      packageJson: JSON.stringify({
        dependencies: { next: '16.4.6', react: '19.0.0' },
        devDependencies: { typescript: '5.6.0', tailwindcss: '4.0.0' },
      }),
    })
    expect(byPkg.stacks).toEqual(expect.arrayContaining(['next', 'react', 'ts']))
    expect(byPkg.packs).toContain('next-react-starter')
    const ids = byPkg.skills.map((s) => s.id)
    expect(ids[0]).toBe('next-dev-loop')
    expect(ids.slice(0, 4)).toEqual([
      'next-dev-loop',
      'nextjs-turbopack',
      'react-patterns',
      'coding-standards',
    ])
    expect(ids).toContain('react-patterns')
    expect(ids).toContain('coding-standards')
    expect(ids).not.toContain('tanstack-bundle-size')
    expect(ids).not.toContain('prisma-patterns')
    expect(ids).not.toContain('power-apps-skill')
    expect(byPkg.essentials?.some((s) => s.id === 'ponytail')).toBe(true)
    expect(byPkg.essentials?.some((s) => s.id === 'brainstorming')).toBe(true)
  })

  it('laisse désactiver les essentials et peut inclure les commands du pack', () => {
    const off = recommendSkills(catalog(), { stack: 'next', includeEssentials: false })
    expect(off.essentials).toBeUndefined()
    const withCmds = recommendSkills(catalog(), { stack: 'next', includeCommands: true })
    expect(withCmds.commands).toEqual(expect.arrayContaining(['commit', 'ready-pr']))
  })
})

describe('listCollections / getCollection', () => {
  it('liste les collections de façon compacte', () => {
    const result = listCollections(catalog())
    expect(result.collections.length).toBeGreaterThanOrEqual(2)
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

  it('conserve le SKILL.md statique (pas un résumé généré)', () => {
    const skillMd = `---\nlicense: MIT\n---\n# Gateguard\n\n${'static body '.repeat(800)}`
    const result = buildGetSkillResult({
      skill: detail('gateguard'),
      skillMd,
      source: null,
    })
    expect(result.skillMd).toBe(skillMd)
    expect(String(result.skillMd).length).toBeGreaterThan(8000)
    expect(String(result.skillMd)).not.toMatch(/<!DOCTYPE html/i)
  })

  it('signale not_found sans skill', () => {
    expect(buildGetSkillResult({ skill: null, skillMd: null, source: null, id: 'nope' })).toEqual({
      error: 'not_found',
      id: 'nope',
    })
  })
})
