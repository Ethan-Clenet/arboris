import {
  COMPAT_ORDER,
  toHomeSkill,
  type Catalog,
  type Category,
  type CollectionDetail,
  type CollectionSummary,
  type HomeCatalog,
  type HomeCollectionLink,
  type SkillDetail,
  type SkillSummary,
} from '#/lib/catalog'
import { skillFromManifest, type CatalogManifest } from '#/lib/catalog-manifest'
import { isIndexableSkill } from '#/lib/seo'
import {
  computeSkillFacets,
  filterAndSortSkills,
  paginateSkills,
  skillsListPath,
  toSkillListItem,
  SKILLS_PAGE_SIZE,
  type SkillsListPage,
  type SkillsSearch,
} from '#/lib/skills-list'
import { toCommandSummary } from '#/lib/command-file'
import { resolveCommand } from '#/server/commands.server'
import {
  clearCatalogManifestCache,
  loadCatalogFromManifest,
  loadCatalogManifest,
  setCatalogManifestOverride as setManifestOverride,
} from './catalog-source.server'

/** TTL cache catalogue (évite de reparser le JSON à chaque requête). */
export const CATALOG_TTL_MS = 1_200_000

let catalogCache: { value: Catalog; expiresAt: number } | null = null
let catalogInflight: Promise<Catalog> | null = null

export function setCatalogManifestOverride(manifest: CatalogManifest | null) {
  catalogCache = null
  catalogInflight = null
  setManifestOverride(manifest)
}

export function invalidateCatalogCache() {
  catalogCache = null
  catalogInflight = null
  clearCatalogManifestCache()
}

async function fetchCatalog(): Promise<Catalog> {
  return loadCatalogFromManifest()
}

export async function loadCatalog(): Promise<Catalog> {
  const now = Date.now()
  if (catalogCache && catalogCache.expiresAt > now) {
    return catalogCache.value
  }
  if (catalogInflight) return catalogInflight

  catalogInflight = fetchCatalog()
    .then((value) => {
      catalogCache = { value, expiresAt: Date.now() + CATALOG_TTL_MS }
      return value
    })
    .finally(() => {
      catalogInflight = null
    })

  return catalogInflight
}

/** Lignes max par onglet home (popular / trending / recent) — HTML initial léger. */
export const HOME_TAB_LIMIT = 8

function toHomeCollectionLink(collection: CollectionSummary): HomeCollectionLink {
  return { id: collection.id, label: collection.label }
}

function sliceHomeFromCatalog(catalog: Catalog): HomeCatalog {
  const indexable = catalog.skills.filter(isIndexableSkill)
  const byScore = [...indexable].sort(
    (a, b) => (b.score ?? -1) - (a.score ?? -1) || a.id.localeCompare(b.id),
  )
  const byStacks = [...indexable].sort(
    (a, b) =>
      b.stacks.length - a.stacks.length ||
      (b.score ?? -1) - (a.score ?? -1) ||
      a.id.localeCompare(b.id),
  )
  const byUpdated = [...indexable].sort(
    (a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '') || a.id.localeCompare(b.id),
  )
  return {
    categories: catalog.categories,
    compatOrder: catalog.compatOrder.length ? catalog.compatOrder : [...COMPAT_ORDER],
    skillTotal: catalog.skills.length,
    popular: byScore.slice(0, HOME_TAB_LIMIT).map(toHomeSkill),
    trending: byStacks.slice(0, HOME_TAB_LIMIT).map(toHomeSkill),
    recent: byUpdated.slice(0, HOME_TAB_LIMIT).map(toHomeSkill),
    collections: catalog.collections.map(toHomeCollectionLink),
  }
}

/** Catalogue réduit pour `/` — dérivé du manifest, sans Neon. */
export async function loadHomeCatalog(): Promise<HomeCatalog> {
  return sliceHomeFromCatalog(await loadCatalog())
}

export async function loadSkill(id: string): Promise<SkillDetail | null> {
  const [catalog, manifest] = await Promise.all([loadCatalog(), loadCatalogManifest()])
  const summary = catalog.skills.find((skill) => skill.id === id)
  if (!summary) return null
  return skillFromManifest(summary, manifest.details[id])
}

/** Contexte léger pour la fiche skill (évite un dump client). */
export async function loadSkillPageContext(id: string): Promise<{
  skill: SkillDetail
  category: Category | null
  related: SkillSummary[]
} | null> {
  const catalog = await loadCatalog()
  const skill = await loadSkill(id)
  if (!skill) return null

  const category = catalog.categories.find((c) => c.id === skill.categoryId) ?? null
  const sameCat = catalog.skills.filter((s) => s.categoryId === skill.categoryId && s.id !== id)
  const fillers = catalog.skills.filter((s) => s.categoryId !== skill.categoryId && s.id !== id)
  const related: SkillSummary[] = []
  for (const row of sameCat) {
    if (related.length >= 3) break
    related.push(row)
  }
  for (const row of fillers) {
    if (related.length >= 3) break
    related.push(row)
  }

  return { skill, category, related }
}

export async function loadCommand(id: string) {
  return resolveCommand(id)
}

/** Page liste `/skills` — uniquement la page visible + facettes (pas le catalogue entier). */
export async function loadSkillsListPage(search: SkillsSearch = {}): Promise<SkillsListPage> {
  const catalog = await loadCatalog()
  const filtered = filterAndSortSkills(catalog.skills, catalog.categories, search)
  const { page, pageCount, slice } = paginateSkills(filtered, search.page, SKILLS_PAGE_SIZE)
  const currentSearch: SkillsSearch = {
    ...search,
    page: page > 1 ? page : undefined,
  }
  return {
    categories: catalog.categories,
    compatOrder: catalog.compatOrder,
    facets: computeSkillFacets(catalog.skills),
    skills: slice.map(toSkillListItem),
    page,
    pageSize: SKILLS_PAGE_SIZE,
    total: filtered.length,
    totalUnfiltered: catalog.skills.length,
    pageCount,
    search: currentSearch,
    path: skillsListPath(currentSearch),
  }
}

/** Index `/commands` — pas de skills (évite ~4 Mo d’hydratation). */
export async function loadCommandsIndex() {
  const catalog = await loadCatalog()
  return { commands: catalog.commands }
}

/** Index `/collections` et `/getting-started`. */
export async function loadCollectionsIndex() {
  const catalog = await loadCatalog()
  return { collections: catalog.collections }
}

export async function loadCollection(id: string): Promise<CollectionDetail | null> {
  const catalog = await loadCatalog()
  const summary = catalog.collections.find((c) => c.id === id)
  if (!summary) return null

  const skillMap = new Map(catalog.skills.map((s) => [s.id, s]))
  const skills = summary.skillIds
    .map((sid) => skillMap.get(sid))
    .filter((s): s is SkillSummary => Boolean(s))

  const commandDetails = (
    await Promise.all(summary.commandIds.map((cid) => resolveCommand(cid)))
  ).filter((c): c is NonNullable<typeof c> => Boolean(c))

  return {
    ...summary,
    skills,
    commands: commandDetails.map(toCommandSummary),
  }
}
