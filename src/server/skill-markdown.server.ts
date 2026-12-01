import { tryLoadSkillFile as readSkillFile } from '#/lib/skill-file'
import { isSafeCatalogId } from '#/lib/safe-path'
import { defaultSkillsDir, resolvePackageRoot } from '#/lib/package-root'
import { SITE_URL } from '#/lib/site'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

const SKILLS_DIR = defaultSkillsDir(resolvePackageRoot(import.meta.url))

function publicSkillMdPath(id: string): string {
  return join(process.cwd(), 'public', 'catalog', 'skills', `${id}.md`)
}

function catalogOrigin(): string | null {
  const vercel = process.env.VERCEL_URL?.trim()
  if (vercel) return `https://${vercel.replace(/^https?:\/\//, '')}`
  if (process.env.NODE_ENV === 'development') return null
  return SITE_URL
}

/** SKILL.md : disque package, copie CDN `public/catalog/skills`, sinon fetch du déploiement. */
export async function loadSkillMarkdown(id: string): Promise<string | null> {
  if (!isSafeCatalogId(id)) return null

  const fromPackage = await readSkillFile(SKILLS_DIR, id)
  if (fromPackage?.trim()) return fromPackage.trim()

  try {
    const fromPublic = await readFile(publicSkillMdPath(id), 'utf-8')
    if (fromPublic.trim()) return fromPublic.trim()
  } catch {
    // pas de copie locale (serverless) — essai CDN
  }

  const origin = catalogOrigin()
  if (!origin) return null
  try {
    const res = await fetch(`${origin}/catalog/skills/${encodeURIComponent(id)}.md`)
    if (!res.ok) return null
    const text = (await res.text()).trim()
    return text || null
  } catch {
    return null
  }
}
