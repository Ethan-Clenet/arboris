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

/** Origine publique uniquement — jamais VERCEL_URL (preview SSO / *.vercel.app). */
function catalogOrigin(): string {
  return SITE_URL
}

/** True si le texte ressemble à un SKILL.md, pas à une page HTML (auth Vercel). */
export function isSkillMarkdownText(text: string, contentType?: string | null): boolean {
  const type = contentType?.split(';')[0]?.trim().toLowerCase() ?? ''
  if (type === 'text/html' || type === 'application/xhtml+xml') return false
  const trimmed = text.trimStart()
  if (!trimmed) return false
  if (/^<!DOCTYPE html/i.test(trimmed) || /^<html[\s>]/i.test(trimmed)) return false
  const head = trimmed.slice(0, 800)
  if (/<html[\s>]/i.test(head) && /data-dpl-id|vercel/i.test(head)) return false
  return true
}

function catalogFetchHeaders(extra?: HeadersInit): Headers {
  const headers = new Headers(extra)
  if (!headers.has('Accept')) {
    headers.set('Accept', 'text/markdown, text/plain;q=0.9, */*;q=0.1')
  }
  return headers
}

export type LoadSkillMarkdownOptions = {
  /** En-têtes à transférer vers le fetch CDN (cookie preview, bypass). */
  fetchHeaders?: HeadersInit
}

/** SKILL.md : disque package, `public/catalog/skills` si présent, sinon fetch SITE_URL (jamais VERCEL_URL). */
export async function loadSkillMarkdown(
  id: string,
  opts: LoadSkillMarkdownOptions = {},
): Promise<string | null> {
  if (!isSafeCatalogId(id)) return null

  const fromPackage = await readSkillFile(SKILLS_DIR, id)
  if (fromPackage?.trim() && isSkillMarkdownText(fromPackage)) return fromPackage.trim()

  try {
    const fromPublic = await readFile(publicSkillMdPath(id), 'utf-8')
    if (fromPublic.trim() && isSkillMarkdownText(fromPublic)) return fromPublic.trim()
  } catch {
    // pas de copie locale (serverless) — essai CDN
  }

  const origin = catalogOrigin()
  if (!origin) return null
  try {
    const res = await fetch(`${origin}/catalog/skills/${encodeURIComponent(id)}.md`, {
      headers: catalogFetchHeaders(opts.fetchHeaders),
      redirect: 'manual',
    })
    if (!res.ok) return null
    const text = (await res.text()).trim()
    if (!text || !isSkillMarkdownText(text, res.headers.get('content-type'))) return null
    return text
  } catch {
    return null
  }
}
