import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SkillDetail } from '#/lib/catalog'

vi.mock('./catalog.server', () => ({
  loadSkill: vi.fn(),
}))

vi.mock('./skill-markdown.server', () => ({
  loadSkillMarkdown: vi.fn(),
}))

vi.mock('#/lib/skill-file', () => ({
  tryLoadSkillFile: vi.fn(),
  loadSkillFileContent: vi.fn(),
}))

import { loadSkill } from './catalog.server'
import { loadSkillMarkdown } from './skill-markdown.server'
import { loadSkillFileContent } from '#/lib/skill-file'
import { loadSkillCopyContent, loadSkillWithCopy, tryLoadSkillFile as tryLoadSkillStatic } from './skill-content.server'

const skill: SkillDetail = {
  id: 'gateguard',
  categoryId: 'security',
  icon: 'shield',
  score: 90,
  securityRecommendation: 'SAFE',
  scannedAt: null,
  publisher: null,
  tech: [],
  compat: [],
  stacks: [],
  tag: { fr: 'Garde', en: 'Guard' },
  act: { fr: 'filtre', en: 'filters' },
  does: { fr: ['a'], en: ['a'] },
  triggers: { fr: ['b'], en: ['b'] },
  securityReport: null,
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(loadSkill).mockResolvedValue(skill)
  vi.mocked(loadSkillMarkdown).mockResolvedValue(null)
  vi.mocked(loadSkillFileContent).mockResolvedValue(null)
})

describe('loadSkillCopyContent', () => {
  it('retourne null si le skill n’existe pas', async () => {
    vi.mocked(loadSkill).mockResolvedValue(null)
    expect(await loadSkillCopyContent('x', 'fr')).toBeNull()
  })

  it('privilégie le fichier statique, puis markdown généré', async () => {
    vi.mocked(loadSkillMarkdown).mockResolvedValue('# disk')
    expect(await loadSkillCopyContent('gateguard', 'fr')).toBe('# disk')

    vi.mocked(loadSkillMarkdown).mockResolvedValue(null)
    vi.mocked(loadSkillFileContent).mockResolvedValue('# generated-file')
    expect(await loadSkillCopyContent('gateguard', 'en')).toBe('# generated-file')

    vi.mocked(loadSkillFileContent).mockResolvedValue(null)
    const md = await loadSkillCopyContent('gateguard', 'fr')
    expect(md).toContain('name: gateguard')
    expect(md).toContain('Garde')
  })
})

describe('tryLoadSkillFile / loadSkillWithCopy', () => {
  it('lit le markdown statique', async () => {
    vi.mocked(loadSkillMarkdown).mockResolvedValue('from disk')
    expect(await tryLoadSkillStatic('gateguard')).toBe('from disk')

    vi.mocked(loadSkillMarkdown).mockResolvedValue(null)
    expect(await tryLoadSkillStatic('gateguard')).toBeNull()
  })

  it('assemble skill + copy, ou null', async () => {
    vi.mocked(loadSkill).mockResolvedValue(null)
    expect(await loadSkillWithCopy('x', 'fr')).toBeNull()

    vi.mocked(loadSkill).mockResolvedValue(skill)
    vi.mocked(loadSkillMarkdown).mockResolvedValue('# copy')
    const packed = await loadSkillWithCopy('gateguard', 'fr')
    expect(packed).toMatchObject({ skill, copyContent: '# copy' })
  })
})
