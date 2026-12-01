import type { Lang } from '#/lib/catalog'
import { agentSkillPath, isAgentName } from '#/lib/agents'
import { installSkillToWorkspace } from '#/lib/skill-install-core'
import { needsInstallConfirm } from '#/lib/skillspector'
import { defaultSkillsDir, resolvePackageRoot } from '#/lib/package-root'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { assertInstallToken } from './install-auth.server'
import { loadSkill } from './catalog.server'
import { loadSkillMarkdown } from './skill-markdown.server'

function workspaceRoot(): string {
  const root = process.env.ARBORIS_WORKSPACE_ROOT?.trim()
  if (!root) throw new Error('workspace_not_configured')
  return resolve(root)
}

const SKILLS_DIR = defaultSkillsDir(resolvePackageRoot(import.meta.url))

export async function installSkillForAgent(input: {
  skillId: string
  agent: string
  lang: Lang
  acknowledgeRisk?: boolean
  installToken?: string
}): Promise<{ path: string }> {
  if (!isAgentName(input.agent)) throw new Error('unknown_agent')

  const skill = await loadSkill(input.skillId)
  if (!skill) throw new Error('skill_not_found')

  if (needsInstallConfirm(skill.score) && !input.acknowledgeRisk) {
    throw new Error('security_blocked')
  }

  assertInstallToken(input.installToken)
  const root = workspaceRoot()
  const result = await installSkillToWorkspace({
    skillId: input.skillId,
    agent: input.agent,
    workspaceRoot: root,
    skillsDir: SKILLS_DIR,
    force: true,
  })

  if (result.ok) {
    return { path: result.path }
  }

  const markdown = await loadSkillMarkdown(input.skillId)
  if (result.error === 'skill_not_found' && markdown) {
    const relativePath = agentSkillPath(input.agent, input.skillId)
    const absolutePath = resolve(root, relativePath)
    await mkdir(dirname(absolutePath), { recursive: true })
    await writeFile(absolutePath, markdown.endsWith('\n') ? markdown : `${markdown}\n`, 'utf-8')
    return { path: relativePath }
  }

  if (result.error === 'skill_not_found') throw new Error('skill_not_found')
  if (result.error === 'invalid_path') throw new Error('invalid_path')
  throw new Error('unknown_agent')
}
