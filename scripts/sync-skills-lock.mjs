#!/usr/bin/env node
/**
 * Resynchronise les skills épinglés dans skills-lock.json vers
 * `.agents/skills/` et `prisma/skills/`.
 *
 * Usage:
 *   node scripts/sync-skills-lock.mjs
 *   node scripts/sync-skills-lock.mjs convex-auth supabase
 *   node scripts/sync-skills-lock.mjs --dry-run
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const LOCK_PATH = join(ROOT, 'skills-lock.json')
const AGENTS_DIR = join(ROOT, '.agents', 'skills')
const PRISMA_DIR = join(ROOT, 'prisma', 'skills')

function parseArgs(argv) {
  const ids = []
  let dryRun = false
  for (const arg of argv) {
    if (arg === '--dry-run') dryRun = true
    else if (arg.startsWith('-')) {
      console.error(`Option inconnue: ${arg}`)
      process.exit(1)
    } else {
      ids.push(arg)
    }
  }
  return { ids, dryRun }
}

function sh(cmd, args, opts = {}) {
  execFileSync(cmd, args, { stdio: 'inherit', ...opts })
}

async function hashSkillDir(dir) {
  const hash = createHash('sha256')
  async function walk(rel = '') {
    const abs = join(dir, rel)
    const entries = readdirSync(abs, { withFileTypes: true })
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      const child = rel ? `${rel}/${entry.name}` : entry.name
      if (entry.isDirectory()) {
        await walk(child)
      } else if (entry.isFile()) {
        hash.update(child)
        hash.update(readFileSync(join(dir, child)))
      }
    }
  }
  await walk()
  return hash.digest('hex')
}

function sparseClone(repo, workdir, skillRelDir) {
  mkdirSync(workdir, { recursive: true })
  const env = { ...process.env, GIT_LFS_SKIP_SMUDGE: '1' }
  const normalized = skillRelDir.replace(/\\/g, '/').replace(/\/$/, '')
  const alreadyCloned = existsSync(join(workdir, '.git'))

  if (!alreadyCloned) {
    sh('git', ['init', '-q'], { cwd: workdir, env })
    sh('git', ['remote', 'add', 'origin', `https://github.com/${repo}.git`], { cwd: workdir, env })
    try {
      sh('git', ['fetch', '--depth', '1', '--filter=blob:none', 'origin', 'HEAD'], { cwd: workdir, env })
    } catch {
      sh('git', ['fetch', '--depth', '1', 'origin', 'HEAD'], { cwd: workdir, env })
    }
    sh('git', ['sparse-checkout', 'init', '--no-cone'], { cwd: workdir, env })
  }

  writeFileSync(join(workdir, '.git/info/sparse-checkout'), `/${normalized}/\n`)
  sh('git', ['sparse-checkout', 'reapply'], { cwd: workdir, env })
  sh('git', ['checkout', '-q', 'FETCH_HEAD'], { cwd: workdir, env })
}

function copySkillTree(srcDir, destDir) {
  if (existsSync(destDir)) rmSync(destDir, { recursive: true, force: true })
  mkdirSync(dirname(destDir), { recursive: true })
  cpSync(srcDir, destDir, { recursive: true })
}

/** Aligné sur import-vendor-skills.mjs : origin Cloudflare pour les skills cloudflare/*. */
function patchOrigin(skillMd, publisher) {
  let text = skillMd
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)
  if (!text.startsWith('---')) {
    return `---\nmetadata:\n  origin: ${publisher}\n---\n\n${text}`
  }
  const end = text.indexOf('\n---', 3)
  if (end === -1) return text
  const fm = text.slice(4, end)
  const body = text.slice(end + 4)
  let nextFm = fm
  if (/^metadata:\s*$/m.test(fm) || /^metadata:\s*\n/m.test(fm)) {
    if (/^[ \t]+origin:/m.test(fm)) {
      nextFm = fm.replace(/^[ \t]+origin:\s*.+$/m, `  origin: ${publisher}`)
    } else {
      nextFm = fm.replace(/^metadata:\s*$/m, `metadata:\n  origin: ${publisher}`)
      if (nextFm === fm) {
        nextFm = fm.replace(/^(metadata:\s*\n)/m, `$1  origin: ${publisher}\n`)
      }
    }
  } else if (/^origin:/m.test(fm)) {
    nextFm = fm.replace(/^origin:\s*.+$/m, `origin: ${publisher}`)
  } else {
    nextFm = `${fm.trimEnd()}\nmetadata:\n  origin: ${publisher}\n`
  }
  return `---\n${nextFm.trimEnd()}\n---${body.startsWith('\n') ? body : `\n${body}`}`
}

function publisherForSource(source) {
  if (String(source).startsWith('cloudflare/')) return 'Cloudflare'
  if (source === 'DietrichGebert/ponytail') return 'DietrichGebert'
  if (source === 'JuliusBrussee/caveman') return 'JuliusBrussee'
  if (source === 'ayghri/i-have-adhd') return 'ayghri'
  if (source === 'heydamir/unslop') return 'heydamir'
  return null
}

/** Attribution CC BY 4.0 réappliquée à chaque sync (auteur + source + licence). */
const CC_BY_ATTRIBUTION = {
  'heydamir/unslop': {
    author: 'Damir Sokolovsky',
    authorUrl: 'https://github.com/heydamir',
    sourceUrl: 'https://github.com/heydamir/unslop',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
}

const CC_BY_MARKER = '<!-- arboris-attribution:cc-by-4.0 -->'

function applyCcByAttribution(destDir, source) {
  const spec = CC_BY_ATTRIBUTION[source]
  if (!spec) return
  const skillPath = join(destDir, 'SKILL.md')
  if (!existsSync(skillPath)) return
  let text = readFileSync(skillPath, 'utf-8')
  if (text.includes(CC_BY_MARKER)) return
  const block = [
    CC_BY_MARKER,
    `**Attribution (CC BY 4.0)** — Auteur : [${spec.author}](${spec.authorUrl}).`,
    `Source : [${source}](${spec.sourceUrl}).`,
    `Licence : [CC BY 4.0](${spec.licenseUrl}).`,
    '',
  ].join('\n')
  const heading = text.match(/^# .+$/m)
  if (heading && heading.index !== undefined) {
    const at = heading.index + heading[0].length
    text = `${text.slice(0, at)}\n\n${block}${text.slice(at).replace(/^\n+/, '\n')}`
  } else {
    text = `${text.trimEnd()}\n\n${block}`
  }
  writeFileSync(skillPath, text)
}

function readHeadSha(workdir) {
  return execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: workdir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
}

function applyPublisherOrigin(destDir, publisher) {
  if (!publisher) return
  const skillPath = join(destDir, 'SKILL.md')
  if (!existsSync(skillPath)) return
  writeFileSync(skillPath, patchOrigin(readFileSync(skillPath, 'utf-8'), publisher))
}

function skillDirFromPath(skillPath) {
  const normalized = skillPath.replace(/\\/g, '/')
  return normalized.replace(/\/SKILL\.md$/i, '')
}

async function syncOne(id, entry, scratch, dryRun) {
  const skillRelDir = skillDirFromPath(entry.skillPath)
  const repoDir = join(scratch, entry.source.replace('/', '__'))
  const srcDir = join(repoDir, skillRelDir)
  let commit = typeof entry.commit === 'string' && /^[a-f0-9]{40}$/i.test(entry.commit) ? entry.commit : undefined

  console.log(`→ ${id} (${entry.source}/${skillRelDir})`)
  if (!dryRun) {
    sparseClone(entry.source, repoDir, skillRelDir)
    if (!existsSync(join(srcDir, 'SKILL.md'))) {
      throw new Error(`SKILL.md introuvable: ${srcDir}`)
    }
    commit = readHeadSha(repoDir)
    copySkillTree(srcDir, join(AGENTS_DIR, id))
    copySkillTree(srcDir, join(PRISMA_DIR, id))
    const publisher = publisherForSource(entry.source)
    applyPublisherOrigin(join(AGENTS_DIR, id), publisher)
    applyPublisherOrigin(join(PRISMA_DIR, id), publisher)
    applyCcByAttribution(join(AGENTS_DIR, id), entry.source)
    applyCcByAttribution(join(PRISMA_DIR, id), entry.source)
  }

  const hashSource = dryRun ? join(PRISMA_DIR, id) : join(AGENTS_DIR, id)
  if (!existsSync(join(hashSource, 'SKILL.md'))) {
    throw new Error(`Skill local introuvable pour hash: ${hashSource}`)
  }
  const computedHash = await hashSkillDir(hashSource)
  return { computedHash, commit }
}

async function main() {
  const { ids: filter, dryRun } = parseArgs(process.argv.slice(2))
  const lock = JSON.parse(readFileSync(LOCK_PATH, 'utf-8'))
  const entries = Object.entries(lock.skills)
  const selected = filter.length
    ? entries.filter(([id]) => filter.includes(id))
    : entries

  if (filter.length && selected.length !== filter.length) {
    const missing = filter.filter((id) => !lock.skills[id])
    console.error(`Skills absents du lock: ${missing.join(', ')}`)
    process.exit(1)
  }

  const scratch = mkdtempSync(join(tmpdir(), 'arboris-skills-lock-'))
  const updated = { ...lock, skills: { ...lock.skills } }

  try {
    for (const [id, entry] of selected) {
      const { computedHash, commit } = await syncOne(id, entry, scratch, dryRun)
      updated.skills[id] = {
        source: entry.source,
        sourceType: entry.sourceType,
        skillPath: entry.skillPath,
        ...(commit ? { commit } : {}),
        computedHash,
      }
      const pin = commit ? ` @ ${commit.slice(0, 12)}` : ''
      console.log(`  ✓ ${id}${pin} → ${computedHash.slice(0, 12)}…`)
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }

  if (!dryRun) {
    writeFileSync(LOCK_PATH, `${JSON.stringify(updated, null, 2)}\n`)
    console.log(`\nLock mis à jour: ${LOCK_PATH}`)
  } else {
    console.log('\n(dry-run — lock non écrit)')
  }
}

main().catch((error) => {
  console.error('❌ sync-skills-lock:', error instanceof Error ? error.message : error)
  process.exit(1)
})
