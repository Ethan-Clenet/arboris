import { isIndexableSkill, SITEMAP_INCLUDE_SKILL_PAGES } from '#/lib/seo'
import { collectionSeedSitemapUrls, todayLastmod } from '#/lib/sitemap-sources'
import { toLastmod, type SitemapUrl } from '#/lib/sitemap'
import { loadCatalog } from './catalog.server'

export async function collectionSitemapUrls(): Promise<SitemapUrl[]> {
  try {
    const catalog = await loadCatalog()
    if (catalog.collections.length > 0) {
      const day = todayLastmod()
      return catalog.collections.map((row) => ({
        path: `/collections/${encodeURIComponent(row.id)}`,
        changefreq: 'weekly' as const,
        priority: '0.7',
        lastmod: day,
      }))
    }
  } catch {
    // manifest absent — fallback seed
  }
  return collectionSeedSitemapUrls()
}

export async function skillSitemapUrls(): Promise<SitemapUrl[]> {
  if (!SITEMAP_INCLUDE_SKILL_PAGES) return []
  const day = todayLastmod()
  try {
    const catalog = await loadCatalog()
    return catalog.skills.filter(isIndexableSkill).map((row) => ({
      path: `/skills/${encodeURIComponent(row.id)}`,
      changefreq: 'weekly' as const,
      priority: '0.6',
      lastmod: toLastmod(row.updatedAt) ?? day,
    }))
  } catch {
    return []
  }
}
