import { skillLabel, type Catalog, type SkillDetail, type SkillSummary } from './catalog'
import { detectStacks } from './mcp-detect-stack'
import type { SkillGithubSource } from './skill-github'

export const MCP_SEARCH_DEFAULT_LIMIT = 8
export const MCP_SEARCH_MAX_LIMIT = 20
export const MCP_SKILL_MD_MAX_CHARS = 50_000

export type McpSearchInput = {
  query?: string
  collection?: string
  tags?: string[]
  limit?: number
}

export type McpRecommendInput = {
  stack?: string
  packageJson?: string
  limit?: number
}

export type McpSkillHit = {
  id: string
  title: string
  tag: string
  stacks: string[]
  tech: string[]
  score: number | null
}

function clampLimit(limit: number | undefined): number {
  const n = limit == null || Number.isNaN(Number(limit)) ? MCP_SEARCH_DEFAULT_LIMIT : Math.floor(Number(limit))
  if (n < 1) return 1
  return Math.min(n, MCP_SEARCH_MAX_LIMIT)
}

function compactSkill(skill: SkillSummary, lang: 'fr' | 'en' = 'fr'): McpSkillHit {
  return {
    id: skill.id,
    title: skillLabel(skill),
    tag: lang === 'en' ? skill.tag.en : skill.tag.fr,
    stacks: skill.stacks,
    tech: skill.tech.slice(0, 8),
    score: skill.score,
  }
}

function sortByScore(a: SkillSummary, b: SkillSummary): number {
  return (b.score ?? -1) - (a.score ?? -1) || a.id.localeCompare(b.id)
}

export function searchSkills(catalog: Catalog, input: McpSearchInput = {}): {
  total: number
  skills: McpSkillHit[]
} {
  const query = input.query?.trim().toLowerCase() ?? ''
  const tags = (input.tags ?? []).map((tag) => tag.trim().toLowerCase()).filter(Boolean)
  const collection = input.collection?.trim()
  const allowedIds = collection
    ? new Set(catalog.collections.find((col) => col.id === collection)?.skillIds ?? [])
    : null

  const catById = new Map(catalog.categories.map((category) => [category.id, category]))
  const matched = catalog.skills.filter((skill) => {
    if (allowedIds && !allowedIds.has(skill.id)) return false
    if (tags.length) {
      const hayTags = [...skill.tech, ...skill.stacks].map((item) => item.toLowerCase())
      if (!tags.every((tag) => hayTags.some((item) => item.includes(tag)))) return false
    }
    if (query) {
      const category = catById.get(skill.categoryId)
      const hay = `${skill.id} ${skillLabel(skill)} ${skill.tag.fr} ${skill.tag.en} ${skill.tech.join(' ')} ${
        skill.stacks.join(' ')
      } ${skill.publisher ?? ''} ${category ? `${category.label.fr} ${category.label.en}` : ''}`.toLowerCase()
      if (!hay.includes(query)) return false
    }
    return true
  })

  const sorted = [...matched].sort(sortByScore)
  const limit = clampLimit(input.limit)
  return {
    total: sorted.length,
    skills: sorted.slice(0, limit).map((skill) => compactSkill(skill)),
  }
}

export function recommendSkills(catalog: Catalog, input: McpRecommendInput = {}): {
  stacks: string[]
  skills: McpSkillHit[]
} {
  const stacks = detectStacks(
    { stack: input.stack, packageJson: input.packageJson },
    catalog.stacks.map((stack) => ({ id: stack.id, label: stack.label })),
  )
  if (stacks.length === 0) return { stacks: [], skills: [] }

  const featured = new Set(
    stacks.flatMap((id) => catalog.stacks.find((stack) => stack.id === id)?.skillIds ?? []),
  )
  const overlap = (skill: SkillSummary) => skill.stacks.filter((id) => stacks.includes(id)).length
  const matched = catalog.skills.filter((skill) => overlap(skill) > 0)
  matched.sort((a, b) => {
    const feat = Number(featured.has(b.id)) - Number(featured.has(a.id))
    if (feat) return feat
    const ov = overlap(b) - overlap(a)
    if (ov) return ov
    return sortByScore(a, b)
  })
  const limit = clampLimit(input.limit)
  return {
    stacks,
    skills: matched.slice(0, limit).map((skill) => compactSkill(skill)),
  }
}

export function listCollections(catalog: Catalog): {
  collections: Array<{
    id: string
    label: string
    brief: string
    kind: string
    skillCount: number
    commandCount: number
  }>
} {
  return {
    collections: catalog.collections.map((collection) => ({
      id: collection.id,
      label: collection.label.fr,
      brief: collection.brief.fr,
      kind: collection.kind,
      skillCount: collection.skillIds.length,
      commandCount: collection.commandIds.length,
    })),
  }
}

export function getCollection(
  catalog: Catalog,
  id: string,
):
  | {
      id: string
      label: string
      brief: string
      kind: string
      skills: Array<{ id: string; title: string }>
      commands: string[]
    }
  | { error: 'not_found'; id: string } {
  const collection = catalog.collections.find((item) => item.id === id)
  if (!collection) return { error: 'not_found', id }
  const byId = new Map(catalog.skills.map((skill) => [skill.id, skill]))
  return {
    id: collection.id,
    label: collection.label.fr,
    brief: collection.brief.fr,
    kind: collection.kind,
    skills: collection.skillIds.map((skillId) => {
      const skill = byId.get(skillId)
      return { id: skillId, title: skill ? skillLabel(skill) : skillId }
    }),
    commands: collection.commandIds.slice(),
  }
}

export function parseSkillLicense(markdown: string | null | undefined): {
  license: string | null
  attribution: string | null
} {
  if (!markdown) return { license: null, attribution: null }
  const license = markdown.match(/^license:\s*(.+)$/im)?.[1]?.trim() ?? null
  const attribution = markdown.match(/<!--\s*arboris-attribution:([^\s]+)\s*-->/i)?.[1]?.trim() ?? null
  return { license, attribution }
}

export function buildGetSkillResult(input: {
  skill: SkillDetail | null
  skillMd: string | null
  source: SkillGithubSource | null
  id?: string
}): Record<string, unknown> {
  if (!input.skill) return { error: 'not_found', id: input.id ?? '' }
  const parsed = parseSkillLicense(input.skillMd)
  let skillMd = input.skillMd ?? ''
  let truncated = false
  if (skillMd.length > MCP_SKILL_MD_MAX_CHARS) {
    skillMd = `${skillMd.slice(0, MCP_SKILL_MD_MAX_CHARS)}\n…`
    truncated = true
  }
  return {
    id: input.skill.id,
    title: skillLabel(input.skill),
    tag: input.skill.tag.fr,
    publisher: input.skill.publisher,
    stacks: input.skill.stacks,
    tech: input.skill.tech,
    compat: input.skill.compat,
    score: input.skill.score,
    source: input.source,
    license: parsed.license,
    attribution: parsed.attribution ?? input.skill.publisher ?? input.source?.repo ?? null,
    skillMd,
    ...(truncated ? { truncated: true } : {}),
  }
}
