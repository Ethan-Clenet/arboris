import {
  isCatalogManifest,
  manifestToCatalog,
  type CatalogManifest,
} from '#/lib/catalog-manifest'
import type { Catalog } from '#/lib/catalog'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

let override: CatalogManifest | null = null
let cached: CatalogManifest | null = null

/** Tests : injecte un manifest sans toucher au JSON généré. */
export function setCatalogManifestOverride(manifest: CatalogManifest | null) {
  override = manifest
  cached = null
}

export function clearCatalogManifestCache() {
  cached = null
}

async function readManifestFromDisk(): Promise<CatalogManifest> {
  const candidates = [
    join(process.cwd(), 'src', 'generated', 'catalog-manifest.json'),
    join(process.cwd(), 'public', 'catalog.json'),
  ]
  for (const file of candidates) {
    try {
      const parsed: unknown = JSON.parse(await readFile(file, 'utf-8'))
      if (isCatalogManifest(parsed)) return parsed
    } catch {
      // fichier absent ou JSON invalide — essai suivant
    }
  }
  throw new Error(
    '[catalog] Manifest statique introuvable. Lancer `npm run generate:catalog`.',
  )
}

async function readBundledManifest(): Promise<CatalogManifest> {
  try {
    const mod = (await import('#/generated/catalog-manifest.json')) as {
      default: unknown
    }
    if (isCatalogManifest(mod.default)) return mod.default
  } catch {
    // JSON pas encore généré / hors bundle — fallback disque
  }
  return readManifestFromDisk()
}

export async function loadCatalogManifest(): Promise<CatalogManifest> {
  if (override) return override
  if (cached) return cached
  cached = await readBundledManifest()
  return cached
}

export async function loadCatalogFromManifest(): Promise<Catalog> {
  return manifestToCatalog(await loadCatalogManifest())
}
