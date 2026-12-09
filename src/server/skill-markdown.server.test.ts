import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('#/lib/skill-file', () => ({
  tryLoadSkillFile: vi.fn(),
}))

vi.mock('node:fs/promises', () => ({
  readFile: vi.fn(),
}))

import { tryLoadSkillFile } from '#/lib/skill-file'
import { readFile } from 'node:fs/promises'
import { isSkillMarkdownText, loadSkillMarkdown } from './skill-markdown.server'

describe('isSkillMarkdownText', () => {
  it('accepte un SKILL.md (frontmatter ou titre)', () => {
    expect(isSkillMarkdownText('---\nname: gateguard\n---\n# Gateguard\n')).toBe(true)
    expect(isSkillMarkdownText('# Gateguard\n\nfiltre')).toBe(true)
  })

  it('rejette une page HTML (auth Vercel)', () => {
    const html =
      '<!DOCTYPE html><html data-dpl-id="dpl_x" lang="en-US"><head><title>Login</title></head></html>'
    expect(isSkillMarkdownText(html)).toBe(false)
    expect(isSkillMarkdownText('<html><body>Protected</body></html>')).toBe(false)
  })
})

describe('loadSkillMarkdown', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.mocked(tryLoadSkillFile).mockResolvedValue(null)
    vi.mocked(readFile).mockRejectedValue(new Error('ENOENT'))
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
    vi.stubEnv('VERCEL_URL', 'preview.example.vercel.app')
    vi.stubEnv('VERCEL_AUTOMATION_BYPASS_SECRET', '')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('ignore une réponse HTML 200 du fetch CDN', async () => {
    fetchMock.mockResolvedValue(
      new Response('<!DOCTYPE html><html lang="en-US"><head></head></html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      }),
    )
    await expect(loadSkillMarkdown('gateguard')).resolves.toBeNull()
  })

  it('lit public/catalog/skills sans fetch', async () => {
    const staticMd = '---\nlicense: MIT\n---\n# Gateguard from public\n' + 'x'.repeat(2000)
    vi.mocked(readFile).mockResolvedValue(staticMd)
    const md = await loadSkillMarkdown('gateguard')
    expect(md).toBe(staticMd.trim())
    expect(md?.length).toBeGreaterThan(2000)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('fetch l’origine publique, jamais VERCEL_URL', async () => {
    fetchMock.mockResolvedValue(
      new Response('---\nname: gateguard\n---\n# Gateguard\n', {
        status: 200,
        headers: { 'content-type': 'text/markdown; charset=utf-8' },
      }),
    )
    const md = await loadSkillMarkdown('gateguard')
    expect(md).toContain('# Gateguard')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://arboristhree.xyz/catalog/skills/gateguard.md')
    expect(url).not.toMatch(/vercel\.app/i)
    expect(url).not.toContain('preview.example.vercel.app')
    expect(init.redirect).toBe('manual')
  })
})
