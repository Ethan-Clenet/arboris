import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { catalogManifestPaths, generateCatalogManifest } from './generate-catalog-manifest.ts'
import { isCatalogManifest } from '../src/lib/catalog-manifest.ts'

describe('generateCatalogManifest', () => {
  it('écrit un JSON runtime sans bodyMd', async () => {
    const root = await mkdtemp(join(tmpdir(), 'arboris-catalog-'))
    const { manifest, skillCount } = await generateCatalogManifest({
      root,
      generatedAt: '2026-11-30T00:00:00.000Z',
      writeSkillMarkdown: false,
    })
    expect(skillCount).toBeGreaterThan(500)
    expect(isCatalogManifest(manifest)).toBe(true)
    expect(JSON.stringify(manifest)).not.toContain('"bodyMd"')

    const paths = catalogManifestPaths(root)
    const disk = JSON.parse(await readFile(paths.generated, 'utf-8'))
    expect(disk.skills.length).toBe(skillCount)
    const publicCopy = JSON.parse(await readFile(paths.publicJson, 'utf-8'))
    expect(publicCopy.generatedAt).toBe('2026-11-30T00:00:00.000Z')
    await rm(root, { recursive: true, force: true })
  }, 120_000)
})
