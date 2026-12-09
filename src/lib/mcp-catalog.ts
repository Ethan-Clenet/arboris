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
  includeEssentials?: boolean
  includeCommands?: boolean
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

const STACK_SPECIFICITY: Record<string, number> = {
  next: 10,
  nuxt: 10,
  remix: 9,
  svelte: 8,
  vue: 8,
  angular: 8,
  expo: 8,
  tanstack: 8,
  astro: 8,
  nestjs: 8,
  prisma: 7,
  drizzle: 7,
  supabase: 7,
  firebase: 7,
  convex: 7,
  vite: 6,
  'react-native': 6,
  tailwind: 5,
  shadcn: 5,
  playwright: 5,
  vitest: 4,
  jest: 4,
  react: 3,
  node: 2,
  ts: 2,
  js: 1,
}

const EXCLUSIVE_STACKS = new Set([
  'tanstack',
  'remix',
  'vite',
  'supabase',
  'prisma',
  'drizzle',
  'expo',
  'vue',
  'nuxt',
  'svelte',
  'angular',
  'nestjs',
  'firebase',
  'convex',
  'astro',
  'spring-boot',
])

const PACK_BY_STACK: Record<string, string> = {
  next: 'next-react-starter',
  react: 'react-ts-starter',
  tanstack: 'tanstack-starter',
  prisma: 'prisma-postgres-starter',
  drizzle: 'drizzle-starter',
  supabase: 'supabase-starter',
  angular: 'angular-starter',
  fastapi: 'fastapi-starter',
}

const ESSENTIAL_COLLECTION_IDS = ['economie-de-tokens', 'methode-dev-agentique', 'ship-safely'] as const

const ESSENTIAL_CORE_IDS = [
  'ponytail',
  'caveman',
  'i-have-adhd',
  'context-engineering',
  'brainstorming',
  'writing-plans',
  'verification-before-completion',
  'systematic-debugging',
  'superpowers-tdd',
  'spec-driven-development',
  'ce-plan',
  'ce-debug',
]

const SEARCH_ALIASES: Record<string, string[]> = {
  nextjs: ['next', 'next.js'],
  next: ['next', 'next.js', 'nextjs'],
  typescript: ['typescript', 'ts'],
  ts: ['ts', 'typescript'],
  react: ['react'],
}

function foldText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
}

function tokenizeQuery(query: string): string[] {
  return foldText(query)
    .split(/[^a-z0-9.+]+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2)
}

function expandToken(token: string): string[] {
  const aliases = SEARCH_ALIASES[token]
  return aliases ? [token, ...aliases] : [token]
}

function skillHasExclusiveMismatch(skill: SkillSummary, detected: Set<string>): boolean {
  const markers = [...skill.stacks, ...skill.tech.map((item) => foldText(item).replace(/\s+/g, '-'))]
  if (foldText(skill.id).includes('tanstack') || foldText(skillLabel(skill)).includes('tanstack')) {
    markers.push('tanstack')
  }
  for (const marker of markers) {
    const folded = foldText(marker)
    for (const exclusive of EXCLUSIVE_STACKS) {
      if (folded === exclusive || folded.includes(exclusive)) {
        if (!detected.has(exclusive)) return true
      }
    }
  }
  return false
}

function matchingPacks(catalog: Catalog, stacks: string[]): Catalog['collections'] {
  const packs: Catalog['collections'] = []
  const seen = new Set<string>()
  const ordered = [...stacks].sort(
    (a, b) => (STACK_SPECIFICITY[b] ?? 0) - (STACK_SPECIFICITY[a] ?? 0),
  )
  for (const stack of ordered) {
    const packId = PACK_BY_STACK[stack] ?? `${stack}-starter`
    if (seen.has(packId)) continue
    const collection = catalog.collections.find((col) => col.id === packId)
    if (!collection) continue
    seen.add(packId)
    packs.push(collection)
  }
  if (stacks.includes('next')) {
    return packs.filter((pack) => pack.id !== 'react-ts-starter' && pack.id !== 'node-api-starter')
  }
  return packs
}

function rankRecommendSkill(
  skill: SkillSummary,
  detected: Set<string>,
  packSkillIds: Set<string>,
  packOrder: string[],
): number {
  let rank = 0
  if (packSkillIds.has(skill.id)) {
    const packIndex = packOrder.indexOf(skill.id)
    rank += 10_000 + (packIndex < 0 ? 0 : Math.max(0, (packOrder.length - packIndex) * 100))
  }
  for (const stack of skill.stacks) {
    if (detected.has(stack)) rank += (STACK_SPECIFICITY[stack] ?? 1) * 10
  }
  const hay = foldText(`${skill.id} ${skillLabel(skill)} ${skill.tech.join(' ')}`)
  if (detected.has('next') && hay.includes('next')) rank += 80
  return rank
}

function essentialHits(catalog: Catalog): McpSkillHit[] {
  const allowed = new Set(
    ESSENTIAL_COLLECTION_IDS.flatMap(
      (id) => catalog.collections.find((col) => col.id === id)?.skillIds ?? [],
    ),
  )
  const byId = new Map(catalog.skills.map((skill) => [skill.id, skill]))
  const hits: McpSkillHit[] = []
  for (const id of ESSENTIAL_CORE_IDS) {
    if (!allowed.has(id)) continue
    const skill = byId.get(id)
    if (skill) hits.push(compactSkill(skill))
  }
  return hits
}

export function searchSkills(catalog: Catalog, input: McpSearchInput = {}): {
  total: number
  skills: McpSkillHit[]
} {
  const query = input.query?.trim() ?? ''
  const tokens = tokenizeQuery(query)
  const tags = (input.tags ?? []).map((tag) => tag.trim().toLowerCase()).filter(Boolean)
  const collection = input.collection?.trim()
  const allowedIds = collection
    ? new Set(catalog.collections.find((col) => col.id === collection)?.skillIds ?? [])
    : null

  const catById = new Map(catalog.categories.map((category) => [category.id, category]))
  const scored: Array<{ skill: SkillSummary; rank: number }> = []
  for (const skill of catalog.skills) {
    if (allowedIds && !allowedIds.has(skill.id)) continue
    if (tags.length) {
      const hayTags = [...skill.tech, ...skill.stacks].map((item) => item.toLowerCase())
      if (!tags.every((tag) => hayTags.some((item) => item.includes(tag)))) continue
    }
    const category = catById.get(skill.categoryId)
    const titleHay = foldText(`${skill.id} ${skillLabel(skill)}`)
    const stackHay = foldText(`${skill.stacks.join(' ')} ${skill.tech.join(' ')}`)
    const tagHay = foldText(`${skill.tag.fr} ${skill.tag.en}`)
    const restHay = foldText(
      `${skill.publisher ?? ''} ${category ? `${category.label.fr} ${category.label.en}` : ''}`,
    )
    let rank = 0
    if (tokens.length) {
      for (const token of tokens) {
        const variants = expandToken(token)
        const hit = (hay: string) => variants.some((variant) => hay.includes(variant))
        if (hit(titleHay)) rank += 8
        else if (hit(stackHay)) rank += 6
        else if (hit(tagHay)) rank += 3
        else if (hit(restHay)) rank += 1
      }
      if (rank === 0) continue
    }
    scored.push({ skill, rank })
  }

  scored.sort((a, b) => b.rank - a.rank || sortByScore(a.skill, b.skill))
  const limit = clampLimit(input.limit)
  return {
    total: scored.length,
    skills: scored.slice(0, limit).map((row) => compactSkill(row.skill)),
  }
}

export function recommendSkills(catalog: Catalog, input: McpRecommendInput = {}): {
  stacks: string[]
  packs: string[]
  skills: McpSkillHit[]
  essentials?: McpSkillHit[]
  commands?: string[]
} {
  const stacks = detectStacks(
    { stack: input.stack, packageJson: input.packageJson },
    catalog.stacks.map((stack) => ({ id: stack.id, label: stack.label })),
  )
  if (stacks.length === 0) return { stacks: [], packs: [], skills: [] }

  const detected = new Set(stacks)
  const packs = matchingPacks(catalog, stacks)
  const packOrder = packs.flatMap((pack) => pack.skillIds)
  const packSkillIds = new Set(packOrder)
  const featured = new Set(
    stacks.flatMap((id) => catalog.stacks.find((stack) => stack.id === id)?.skillIds ?? []),
  )

  const candidates = catalog.skills.filter((skill) => {
    if (packSkillIds.size > 0) return packSkillIds.has(skill.id)
    if (skillHasExclusiveMismatch(skill, detected)) return false
    if (featured.has(skill.id)) return true
    return skill.stacks.some((id) => detected.has(id))
  })

  const seen = new Set<string>()
  const ranked = candidates
    .filter((skill) => {
      if (seen.has(skill.id)) return false
      seen.add(skill.id)
      return true
    })
    .map((skill) => ({
      skill,
      rank: rankRecommendSkill(skill, detected, packSkillIds, packOrder),
    }))
    .sort((a, b) => b.rank - a.rank || a.skill.id.localeCompare(b.skill.id))

  const limit = clampLimit(input.limit)
  const includeEssentials = input.includeEssentials !== false
  const result: {
    stacks: string[]
    packs: string[]
    skills: McpSkillHit[]
    essentials?: McpSkillHit[]
    commands?: string[]
  } = {
    stacks,
    packs: packs.map((pack) => pack.id),
    skills: ranked.slice(0, limit).map((row) => compactSkill(row.skill)),
  }
  if (includeEssentials) {
    result.essentials = essentialHits(catalog)
  }
  if (input.includeCommands) {
    result.commands = [...new Set(packs.flatMap((pack) => pack.commandIds))]
  }
  return result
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
