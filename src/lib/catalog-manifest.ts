import {
  COMPAT_ORDER,
  withSkillTitles,
  type Catalog,
  type Category,
  type CollectionSummary,
  type SkillDetail,
  type SkillSummary,
  type Stack,
} from '#/lib/catalog'
import type { CommandSummary } from '#/lib/command-types'
import {
  normalizeRecommendation,
  parseSecurityReport,
  type SkillSecurityReport,
} from '#/lib/skillspector'
import type { CategorySeed, SkillSeed, StackSeed } from '../../prisma/catalog-data'
import type { CollectionSeed } from '#/lib/collections-data'

export const CATALOG_MANIFEST_VERSION = 1 as const

/** Détail de fiche (sans bodyMd) embarqué dans le manifest runtime. */
export type SkillManifestDetail = {
  does: { fr: string[]; en: string[] }
  triggers: { fr: string[]; en: string[] }
  securityReport: SkillSecurityReport | null
}

export type CatalogManifest = {
  version: typeof CATALOG_MANIFEST_VERSION
  generatedAt: string
  categories: Category[]
  stacks: Stack[]
  skills: SkillSummary[]
  details: Record<string, SkillManifestDetail>
  commands: CommandSummary[]
  collections: CollectionSummary[]
  compatOrder: string[]
}

const MAX_MANIFEST_ISSUES = 8
const MAX_ISSUE_TEXT = 280

function clip(value: string | undefined, max = MAX_ISSUE_TEXT): string | undefined {
  if (!value) return value
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}

/** Rapport compact pour le JSON runtime (pas de bodyMd, issues bornées). */
export function compactSecurityReport(
  report: SkillSecurityReport | null,
): SkillSecurityReport | null {
  if (!report) return null
  return {
    riskScore: report.riskScore,
    severity: report.severity,
    recommendation: normalizeRecommendation(report.recommendation),
    issueCount: report.issueCount,
    scannedAt: report.scannedAt,
    scanMode: report.scanMode,
    skillName: report.skillName,
    issues: report.issues.slice(0, MAX_MANIFEST_ISSUES).map((issue) => ({
      id: issue.id,
      category: issue.category,
      pattern: issue.pattern,
      severity: issue.severity,
      finding: clip(issue.finding),
    })),
  }
}

export function skillSeedToSummary(
  seed: SkillSeed,
  generatedAt: string,
): SkillSummary {
  const recommendation = seed.securityRecommendation
    ? normalizeRecommendation(seed.securityRecommendation)
    : seed.score != null
      ? normalizeRecommendation(seed.score >= 70 ? 'SAFE' : seed.score >= 50 ? 'CAUTION' : 'UNSAFE')
      : null

  return {
    id: seed.id,
    categoryId: seed.cat,
    icon: seed.icon,
    score: seed.score,
    securityRecommendation: recommendation,
    scannedAt: seed.scannedAt ?? null,
    updatedAt: seed.scannedAt ?? generatedAt,
    publisher: seed.publisher ?? null,
    tech: seed.tech.slice(),
    compat: seed.compat.slice(),
    stacks: seed.stacks.slice(),
    tag: { fr: seed.tag.fr, en: seed.tag.en },
    act: { fr: seed.act.fr, en: seed.act.en },
  }
}

export function skillSeedToDetail(seed: SkillSeed): SkillManifestDetail {
  return {
    does: {
      fr: seed.does.fr.slice(),
      en: seed.does.en.slice(),
    },
    triggers: {
      fr: seed.triggers.fr.slice(),
      en: seed.triggers.en.slice(),
    },
    securityReport: compactSecurityReport(parseSecurityReport(seed.securityReportJson)),
  }
}

export function categoriesFromSeeds(seeds: CategorySeed[]): Category[] {
  return seeds.map((c) => ({
    id: c.id,
    label: { fr: c.labelFr, en: c.labelEn },
    color: c.color,
    icon: c.icon,
  }))
}

export function stacksFromSeeds(
  stackSeeds: StackSeed[],
  skills: Array<{ id: string; stacks: string[] }>,
): Stack[] {
  return stackSeeds.map((s) => ({
    id: s.id,
    label: s.label,
    icon: s.icon,
    color: s.color,
    brief: { fr: s.briefFr, en: s.briefEn },
    skillIds: skills.filter((skill) => skill.stacks.includes(s.id)).map((skill) => skill.id),
  }))
}

export function collectionsFromSeeds(seeds: CollectionSeed[]): CollectionSummary[] {
  return [...seeds]
    .sort((a, b) => a.sort - b.sort || a.id.localeCompare(b.id))
    .map((c) => ({
      id: c.id,
      icon: c.icon,
      color: c.color,
      kind: c.kind,
      label: { fr: c.labelFr, en: c.labelEn },
      brief: { fr: c.briefFr, en: c.briefEn },
      skillIds: c.skillIds.slice(),
      commandIds: c.commandIds.slice(),
    }))
}

export function buildCatalogManifest(input: {
  generatedAt?: string
  categories: CategorySeed[]
  stacks: StackSeed[]
  skills: SkillSeed[]
  commands: CommandSummary[]
  collections: CollectionSeed[]
}): CatalogManifest {
  const generatedAt = input.generatedAt ?? new Date().toISOString()
  const untitled = input.skills.map((seed) => skillSeedToSummary(seed, generatedAt))
  const skills = withSkillTitles(untitled)
  const details: Record<string, SkillManifestDetail> = {}
  for (const seed of input.skills) {
    details[seed.id] = skillSeedToDetail(seed)
  }

  return {
    version: CATALOG_MANIFEST_VERSION,
    generatedAt,
    categories: categoriesFromSeeds(input.categories),
    stacks: stacksFromSeeds(input.stacks, skills),
    skills,
    details,
    commands: input.commands,
    collections: collectionsFromSeeds(input.collections),
    compatOrder: [...COMPAT_ORDER],
  }
}

export function manifestToCatalog(manifest: CatalogManifest): Catalog {
  return {
    categories: manifest.categories,
    stacks: manifest.stacks,
    skills: manifest.skills,
    commands: manifest.commands,
    collections: manifest.collections,
    compatOrder: manifest.compatOrder.length ? manifest.compatOrder : [...COMPAT_ORDER],
  }
}

export function skillFromManifest(
  summary: SkillSummary,
  detail: SkillManifestDetail | undefined,
): SkillDetail {
  return {
    ...summary,
    does: detail?.does ?? { fr: [], en: [] },
    triggers: detail?.triggers ?? { fr: [], en: [] },
    securityReport: detail?.securityReport ?? null,
  }
}

export function isCatalogManifest(value: unknown): value is CatalogManifest {
  if (!value || typeof value !== 'object') return false
  const rec = value as Record<string, unknown>
  return (
    rec.version === CATALOG_MANIFEST_VERSION &&
    Array.isArray(rec.categories) &&
    Array.isArray(rec.stacks) &&
    Array.isArray(rec.skills) &&
    Array.isArray(rec.commands) &&
    Array.isArray(rec.collections) &&
    typeof rec.details === 'object' &&
    rec.details !== null
  )
}
