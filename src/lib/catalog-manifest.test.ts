import { describe, expect, it } from 'vitest'
import {
  buildCatalogManifest,
  compactSecurityReport,
  isCatalogManifest,
  manifestToCatalog,
  skillFromManifest,
} from './catalog-manifest'
import type { SkillSecurityReport } from './skillspector'

describe('buildCatalogManifest', () => {
  it('assemble summaries, détails sans bodyMd, et collections', () => {
    const manifest = buildCatalogManifest({
      generatedAt: '2026-01-01T00:00:00.000Z',
      categories: [
        { id: 'security', labelFr: 'Sécu', labelEn: 'Sec', color: '#0D9488', icon: 'shield' },
      ],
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
      skills: [
        {
          id: 'gateguard',
          cat: 'security',
          icon: 'shield',
          score: 90,
          securityRecommendation: 'SAFE',
          scannedAt: '2026-01-01T00:00:00.000Z',
          publisher: 'Arboris',
          stacks: ['ts'],
          tech: ['TypeScript'],
          compat: ['Cursor'],
          tag: { fr: 'Garde', en: 'Guard' },
          act: { fr: 'filtre', en: 'filters' },
          does: { fr: ['a'], en: ['a'] },
          triggers: { fr: ['b'], en: ['b'] },
          securityReportJson: JSON.stringify({
            riskScore: 10,
            severity: 'low',
            recommendation: 'SAFE',
            issueCount: 1,
            scannedAt: '2026-01-01T00:00:00.000Z',
            scanMode: 'static',
            issues: [{ id: 'x', category: 'c', pattern: 'p', severity: 'low', finding: 'ok' }],
          }),
          bodyMd: '# secret body',
        },
      ],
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
          kind: 'pack',
          labelFr: 'Sonar',
          labelEn: 'Sonar',
          briefFr: 'b',
          briefEn: 'b',
          skillIds: ['gateguard'],
          commandIds: ['commit'],
          sort: 0,
        },
      ],
    })

    expect(isCatalogManifest(manifest)).toBe(true)
    expect(JSON.stringify(manifest)).not.toContain('# secret body')
    expect(manifest.skills[0]?.id).toBe('gateguard')
    expect(manifest.stacks[0]?.skillIds).toEqual(['gateguard'])
    const catalog = manifestToCatalog(manifest)
    expect(catalog.collections[0]?.id).toBe('sonar')
    const detail = skillFromManifest(manifest.skills[0]!, manifest.details.gateguard)
    expect(detail.does.fr).toEqual(['a'])
    expect(detail.securityReport?.issueCount).toBe(1)
  })
})

describe('compactSecurityReport', () => {
  it('borne les issues et raccourcit les findings', () => {
    const report: SkillSecurityReport = {
      riskScore: 40,
      severity: 'high',
      recommendation: 'CAUTION',
      issueCount: 20,
      scannedAt: '2026-01-01T00:00:00.000Z',
      scanMode: 'static',
      issues: Array.from({ length: 12 }, (_, i) => ({
        id: `i${i}`,
        category: 'c',
        pattern: 'p',
        severity: 'high',
        finding: 'x'.repeat(400),
        explanation: 'drop me',
      })),
    }
    const compact = compactSecurityReport(report)
    expect(compact?.issues).toHaveLength(8)
    expect(compact?.issues[0]?.finding?.length).toBeLessThanOrEqual(280)
    expect(compact?.issues[0]).not.toHaveProperty('explanation')
  })
})
