import type { Lang, SkillDetail } from '#/lib/catalog'
import { buildSkillMarkdown } from '#/lib/catalog'
import { loadSkillFileContent } from '#/lib/skill-file'
import { defaultSkillsDir, resolvePackageRoot } from '#/lib/package-root'
import { loadSkill } from './catalog.server'
import { loadSkillMarkdown } from './skill-markdown.server'

const SKILLS_DIR = defaultSkillsDir(resolvePackageRoot(import.meta.url))

/** Contenu à copier : fichier disque / CDN, sinon markdown généré depuis le manifest. */
export async function loadSkillCopyContent(id: string, lang: Lang): Promise<string | null> {
  const skill = await loadSkill(id)
  if (!skill) return null

  const fromStatic = await loadSkillMarkdown(id)
  if (fromStatic) return fromStatic

  const file = await loadSkillFileContent(SKILLS_DIR, id)
  if (file) return file

  return buildSkillMarkdown(skill, lang)
}

/** Lit le SKILL.md embarqué s'il existe pour ce skill (disque ou copie CDN). */
export async function tryLoadSkillFile(id: string): Promise<string | null> {
  return loadSkillMarkdown(id)
}

export async function loadSkillWithCopy(id: string, lang: Lang): Promise<{
  skill: SkillDetail
  copyContent: string
} | null> {
  const skill = await loadSkill(id)
  if (!skill) return null
  const copyContent = (await loadSkillCopyContent(id, lang)) ?? buildSkillMarkdown(skill, lang)
  return { skill, copyContent }
}
