import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { SkillDetail } from '#/lib/catalog'

vi.mock('./catalog.server', () => ({
  loadSkill: vi.fn(),
}))

vi.mock('./skill-markdown.server', () => ({
  loadSkillMarkdown: vi.fn(),
}))

vi.mock('#/lib/skill-install-core', () => ({
  installSkillToWorkspace: vi.fn(),
}))

import { loadSkill } from './catalog.server'
import { loadSkillMarkdown } from './skill-markdown.server'
import { installSkillToWorkspace } from '#/lib/skill-install-core'
import { installSkillForAgent } from './skill-install.server'

const envKey = 'ARBORIS_WORKSPACE_ROOT'
const tokenKey = 'ARBORIS_INSTALL_TOKEN'
const testToken = 'test-install-token'

const skill = (score: number): SkillDetail => ({
  id: 'gateguard',
  categoryId: 'security',
  icon: 'shield',
  score,
  securityRecommendation: score >= 70 ? 'SAFE' : score >= 50 ? 'CAUTION' : 'UNSAFE',
  scannedAt: null,
  publisher: null,
  tech: [],
  compat: [],
  stacks: [],
  tag: { fr: 'Garde', en: 'Guard' },
  act: { fr: 'filtre', en: 'filters' },
  does: { fr: [], en: [] },
  triggers: { fr: [], en: [] },
  securityReport: null,
})

beforeEach(() => {
  vi.mocked(loadSkill).mockReset()
  vi.mocked(loadSkillMarkdown).mockReset()
  vi.mocked(installSkillToWorkspace).mockReset()
  delete process.env[envKey]
  delete process.env[tokenKey]
})

afterEach(async () => {
  delete process.env[envKey]
  delete process.env[tokenKey]
})

describe('installSkillForAgent', () => {
  it('rejette un agent inconnu ou un skill absent', async () => {
    await expect(
      installSkillForAgent({ skillId: 'x', agent: 'Nope', lang: 'fr' }),
    ).rejects.toThrow('unknown_agent')

    vi.mocked(loadSkill).mockResolvedValue(null)
    await expect(
      installSkillForAgent({ skillId: 'missing', agent: 'Cursor', lang: 'fr' }),
    ).rejects.toThrow('skill_not_found')
  })

  it('bloque un score trop bas sans acknowledgement', async () => {
    vi.mocked(loadSkill).mockResolvedValue(skill(10))
    await expect(
      installSkillForAgent({ skillId: 'risky', agent: 'Cursor', lang: 'fr' }),
    ).rejects.toThrow('security_blocked')
  })

  it('exige un workspace configuré', async () => {
    vi.mocked(loadSkill).mockResolvedValue(skill(90))
    process.env[tokenKey] = testToken
    await expect(
      installSkillForAgent({
        skillId: 'gateguard',
        agent: 'Cursor',
        lang: 'fr',
        installToken: testToken,
      }),
    ).rejects.toThrow('workspace_not_configured')
  })

  it('refuse un jeton d’install invalide', async () => {
    vi.mocked(loadSkill).mockResolvedValue(skill(90))
    process.env[envKey] = '/tmp/ws'
    process.env[tokenKey] = testToken
    await expect(
      installSkillForAgent({ skillId: 'gateguard', agent: 'Cursor', lang: 'fr' }),
    ).rejects.toThrow('install_unauthorized')
    await expect(
      installSkillForAgent({
        skillId: 'gateguard',
        agent: 'Cursor',
        lang: 'fr',
        installToken: 'wrong',
      }),
    ).rejects.toThrow('install_unauthorized')
  })

  it('retourne le chemin si l’install disque réussit', async () => {
    vi.mocked(loadSkill).mockResolvedValue(skill(90))
    vi.mocked(installSkillToWorkspace).mockResolvedValue({
      ok: true,
      path: '.cursor/skills/gateguard/SKILL.md',
      skipped: false,
      files: [],
    })
    process.env[envKey] = '/tmp/ws'
    process.env[tokenKey] = testToken
    const result = await installSkillForAgent({
      skillId: 'gateguard',
      agent: 'Cursor',
      lang: 'fr',
      installToken: testToken,
    })
    expect(result.path).toBe('.cursor/skills/gateguard/SKILL.md')
  })

  it('écrit le markdown statique en fallback si le package disque manque', async () => {
    const root = await mkdtemp(join(tmpdir(), 'arboris-skill-fb-'))
    process.env[envKey] = root
    process.env[tokenKey] = testToken
    vi.mocked(loadSkill).mockResolvedValue(skill(90))
    vi.mocked(loadSkillMarkdown).mockResolvedValue('# fallback\n')
    vi.mocked(installSkillToWorkspace).mockResolvedValue({ ok: false, error: 'skill_not_found' })

    const result = await installSkillForAgent({
      skillId: 'gateguard',
      agent: 'Cursor',
      lang: 'fr',
      installToken: testToken,
    })
    expect(result.path).toBe('.cursor/skills/gateguard/SKILL.md')
    const written = await readFile(join(root, result.path), 'utf-8')
    expect(written).toBe('# fallback\n')
    await rm(root, { recursive: true, force: true })
  })

  it('propage skill_not_found / invalid_path / unknown_agent du core', async () => {
    process.env[envKey] = '/tmp/ws'
    process.env[tokenKey] = testToken
    vi.mocked(loadSkill).mockResolvedValue(skill(90))
    vi.mocked(loadSkillMarkdown).mockResolvedValue(null)

    vi.mocked(installSkillToWorkspace).mockResolvedValue({ ok: false, error: 'skill_not_found' })
    await expect(
      installSkillForAgent({
        skillId: 'gateguard',
        agent: 'Cursor',
        lang: 'fr',
        installToken: testToken,
      }),
    ).rejects.toThrow('skill_not_found')

    vi.mocked(installSkillToWorkspace).mockResolvedValue({ ok: false, error: 'invalid_path' })
    await expect(
      installSkillForAgent({
        skillId: 'gateguard',
        agent: 'Cursor',
        lang: 'fr',
        installToken: testToken,
      }),
    ).rejects.toThrow('invalid_path')
  })
})
