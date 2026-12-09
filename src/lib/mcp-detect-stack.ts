/**
 * Détection de stacks pour recommend_skills.
 * Alias CLI + table deps npm (y compris stacks virtuelles hors catalogue).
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
  next: 'next',
  nextjs: 'next',
  'next-js': 'next',
  vite: 'vite',
  tanstack: 'tanstack',
  drizzle: 'drizzle',
  supabase: 'supabase',
  expo: 'expo',
  vue: 'vue',
  nuxt: 'nuxt',
  nuxtjs: 'nuxt',
  svelte: 'svelte',
  astro: 'astro',
  tailwind: 'tailwind',
  tailwindcss: 'tailwind',
  shadcn: 'shadcn',
  vitest: 'vitest',
  jest: 'jest',
  playwright: 'playwright',
  remix: 'remix',
  nest: 'nestjs',
  nestjs: 'nestjs',
  'react-native': 'react-native',
  reactnative: 'react-native',
}

/** Stacks reconnues même si absentes de `catalog.stacks`. */
const VIRTUAL_STACK_IDS = new Set([
  'next',
  'vite',
  'tanstack',
  'expo',
  'vue',
  'nuxt',
  'svelte',
  'astro',
  'tailwind',
  'shadcn',
  'vitest',
  'jest',
  'playwright',
  'remix',
  'nestjs',
  'react-native',
])

/** Paquets npm fréquents → id de stack. */
const PACKAGE_TO_STACK: Record<string, string> = {
  react: 'react',
  'react-dom': 'react',
  next: 'next',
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
  vite: 'vite',
  nuxt: 'nuxt',
  vue: 'vue',
  svelte: 'svelte',
  astro: 'astro',
  tailwindcss: 'tailwind',
  vitest: 'vitest',
  jest: 'jest',
  playwright: 'playwright',
  '@playwright/test': 'playwright',
  expo: 'expo',
  'react-native': 'react-native',
  'drizzle-kit': 'drizzle',
}

const PACKAGE_PREFIX_TO_STACK: Array<{ prefix: string; stack: string }> = [
  { prefix: '@next/', stack: 'next' },
  { prefix: '@tanstack/', stack: 'tanstack' },
  { prefix: '@vitejs/', stack: 'vite' },
  { prefix: '@supabase/', stack: 'supabase' },
  { prefix: '@prisma/', stack: 'prisma' },
  { prefix: '@expo/', stack: 'expo' },
  { prefix: '@playwright/', stack: 'playwright' },
  { prefix: '@nestjs/', stack: 'nestjs' },
  { prefix: '@vue/', stack: 'vue' },
  { prefix: '@nuxt/', stack: 'nuxt' },
  { prefix: '@sveltejs/', stack: 'svelte' },
  { prefix: '@astrojs/', stack: 'astro' },
  { prefix: '@remix-run/', stack: 'remix' },
  { prefix: '@shadcn/', stack: 'shadcn' },
  { prefix: '@tailwindcss/', stack: 'tailwind' },
]

const STACK_IMPLIES: Record<string, string[]> = {
  next: ['react'],
  nuxt: ['vue'],
  expo: ['react-native'],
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

function isAllowedStack(id: string, ids: Set<string>): boolean {
  return ids.has(id) || VIRTUAL_STACK_IDS.has(id)
}

function resolveOne(token: string, known: KnownStack[]): string | null {
  const ids = knownIds(known)
  const normalized = normalizeStackInput(token)
  if (!normalized) return null
  const alias = ALIASES[normalized]
  if (alias && isAllowedStack(alias, ids)) return alias
  if (isAllowedStack(normalized, ids)) return normalized
  const byLabel = known.find((stack) => normalizeStackInput(stack.label) === normalized)
  return byLabel && isAllowedStack(byLabel.id, ids) ? byLabel.id : null
}

function stackFromPackageName(name: string, known: KnownStack[]): string | null {
  const mapped = PACKAGE_TO_STACK[name]
  if (mapped) return resolveOne(mapped, known) ?? (VIRTUAL_STACK_IDS.has(mapped) ? mapped : null)
  for (const { prefix, stack } of PACKAGE_PREFIX_TO_STACK) {
    if (name.startsWith(prefix)) return stack
  }
  const scoped = name.startsWith('@') ? name.slice(name.indexOf('/') + 1) : name
  return resolveOne(scoped, known)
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
        const mapped = stackFromPackageName(name, known)
        if (mapped && isAllowedStack(mapped, ids)) pushUnique(found, mapped)
      }
    }
  }

  if (input.stack?.trim()) {
    for (const token of tokensFromStackText(input.stack)) {
      const resolved = resolveOne(token, known)
      if (resolved) pushUnique(found, resolved)
    }
  }

  for (const id of [...found]) {
    for (const implied of STACK_IMPLIES[id] ?? []) {
      if (isAllowedStack(implied, ids)) pushUnique(found, implied)
    }
  }

  return found
}
