/**
 * Détection de stacks pour recommend_skills.
 * Alias alignés sur `cli/stack-resolve.ts` (même normalisation).
 */

export type KnownStack = { id: string; label: string }

export type DetectStacksInput = {
  stack?: string
  packageJson?: string
}

/** Copie volontaire de `cli/stack-resolve.ts` — pas d’import CLI (fs) dans le graphe web. */
const ALIASES: Record<string, string> = {
  nodejs: 'node',
  node: 'node',
  javascript: 'js',
  js: 'js',
  typescript: 'ts',
  ts: 'ts',
  fastapi: 'fastapi',
  react: 'react',
  angular: 'angular',
  java: 'java',
  spring: 'spring-boot',
  springboot: 'spring-boot',
  'spring-boot': 'spring-boot',
  docker: 'docker',
  n8n: 'n8n',
  kubernetes: 'k9',
  k8s: 'k9',
  k9s: 'k9',
  k9: 'k9',
  postgres: 'postgresql',
  postgresql: 'postgresql',
  mysql: 'mysql',
  prisma: 'prisma',
}

/** Paquets npm fréquents → id de stack catalogue. */
const PACKAGE_TO_STACK: Record<string, string> = {
  react: 'react',
  'react-dom': 'react',
  next: 'react',
  typescript: 'ts',
  '@angular/core': 'angular',
  '@angular/common': 'angular',
  express: 'node',
  fastify: 'node',
  hono: 'node',
  prisma: 'prisma',
  '@prisma/client': 'prisma',
  pg: 'postgresql',
  postgres: 'postgresql',
  mysql: 'mysql',
  mysql2: 'mysql',
  '@supabase/supabase-js': 'supabase',
  firebase: 'firebase',
  'firebase-admin': 'firebase',
  convex: 'convex',
  '@neondatabase/serverless': 'neon',
  '@libsql/client': 'turso',
  duckdb: 'duckdb',
  'drizzle-orm': 'drizzle',
}

function normalizeStackInput(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/\.js$/i, '')
    .replace(/\s+/g, '-')
    .replace(/_/g, '-')
}

function knownIds(known: KnownStack[]): Set<string> {
  return new Set(known.map((stack) => stack.id))
}

function resolveOne(token: string, known: KnownStack[]): string | null {
  const ids = knownIds(known)
  const normalized = normalizeStackInput(token)
  if (!normalized) return null
  const alias = ALIASES[normalized]
  if (alias && ids.has(alias)) return alias
  if (ids.has(normalized)) return normalized
  const byLabel = known.find((stack) => normalizeStackInput(stack.label) === normalized)
  return byLabel && ids.has(byLabel.id) ? byLabel.id : null
}

function pushUnique(out: string[], id: string): void {
  if (!out.includes(id)) out.push(id)
}

function tokensFromStackText(text: string): string[] {
  return text
    .split(/[,+/|&]+/)
    .map((part) => part.trim())
    .filter(Boolean)
}

function parsePackageNames(raw: string): string[] | null {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    const record = parsed as Record<string, unknown>
    const names = new Set<string>()
    for (const key of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
      const block = record[key]
      if (!block || typeof block !== 'object') continue
      for (const name of Object.keys(block as Record<string, unknown>)) names.add(name)
    }
    return [...names]
  } catch {
    return null
  }
}

export function detectStacks(input: DetectStacksInput, known: KnownStack[]): string[] {
  const found: string[] = []
  const ids = knownIds(known)

  if (input.packageJson?.trim()) {
    const names = parsePackageNames(input.packageJson)
    if (names) {
      for (const name of names) {
        const mapped = PACKAGE_TO_STACK[name]
        if (mapped && ids.has(mapped)) pushUnique(found, mapped)
        const resolved = resolveOne(name.startsWith('@') ? name.slice(name.indexOf('/') + 1) : name, known)
        if (resolved) pushUnique(found, resolved)
      }
    }
  }

  if (input.stack?.trim()) {
    for (const token of tokensFromStackText(input.stack)) {
      const resolved = resolveOne(token, known)
      if (resolved) pushUnique(found, resolved)
    }
  }

  return found
}
