/**
 * Manifest runtime du catalogue (skills / collections / commands) —
 * généré depuis les seeds disque (`loadSkillSeeds`, comme generate-cli-manifest.ts).
 * Pas de Neon : lectures du site, sitemaps et ZIP CLI lisent ce JSON.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { CATEGORIES, STACKS } from '../prisma/catalog-data.ts'
import { loadSkillSeeds } from '../prisma/catalog-from-skills.ts'
import { COLLECTIONS } from '../src/lib/collections-data.ts'
import { toCommandSummary } from '../src/lib/command-types.ts'
import { buildCatalogManifest, type CatalogManifest } from '../src/lib/catalog-manifest.ts'
import { resolveAllCommands } from '../src/server/commands.server.ts'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

export type GenerateCatalogManifestOptions = {
  root?: string
  generatedAt?: string
  writeSkillMarkdown?: boolean
}

export function catalogManifestPaths(root = ROOT) {
  return {
    generated: join(root, 'src', 'generated', 'catalog-manifest.json'),
    publicJson: join(root, 'public', 'catalog.json'),
    publicSkillsDir: join(root, 'public', 'catalog', 'skills'),
  }
}

export async function generateCatalogManifest(
  options: GenerateCatalogManifestOptions = {},
): Promise<{ manifest: CatalogManifest; skillCount: number; markdownFiles: number }> {
  const root = options.root ?? ROOT
  const paths = catalogManifestPaths(root)
  const [seeds, commands] = await Promise.all([loadSkillSeeds(), resolveAllCommands()])
  const manifest = buildCatalogManifest({
    generatedAt: options.generatedAt,
    categories: CATEGORIES,
    stacks: STACKS,
    skills: seeds,
    commands: commands.map(toCommandSummary),
    collections: COLLECTIONS,
  })

  const json = `${JSON.stringify(manifest)}\n`
  await mkdir(dirname(paths.generated), { recursive: true })
  await mkdir(dirname(paths.publicJson), { recursive: true })
  await writeFile(paths.generated, json, 'utf-8')
  await writeFile(paths.publicJson, json, 'utf-8')

  let markdownFiles = 0
  if (options.writeSkillMarkdown !== false) {
    await mkdir(paths.publicSkillsDir, { recursive: true })
    for (const seed of seeds) {
      const body = seed.bodyMd?.trim()
      if (!body) continue
      await writeFile(
        join(paths.publicSkillsDir, `${seed.id}.md`),
        body.endsWith('\n') ? body : `${body}\n`,
        'utf-8',
      )
      markdownFiles += 1
    }
  }

  return { manifest, skillCount: seeds.length, markdownFiles }
}

const invokedDirectly =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(resolve(process.argv[1])).href
if (invokedDirectly) {
  generateCatalogManifest()
    .then(({ skillCount, markdownFiles, manifest }) => {
      console.log(
        `✅ Manifest catalogue: ${skillCount} skills, ${manifest.collections.length} collections, ${manifest.commands.length} commands, ${markdownFiles} SKILL.md`,
      )
    })
    .catch((error) => {
      console.error('❌ Génération manifest catalogue échouée:', error)
      process.exit(1)
    })
}
