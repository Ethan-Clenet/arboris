import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import skillsLock from '../../skills-lock.json' with { type: 'json' }
import { resolveSkillGithubUrl } from './skill-github'

describe('resolveSkillGithubUrl', () => {
  it('résout un skill du lock vers la racine du dépôt GitHub', () => {
    const src = resolveSkillGithubUrl('supabase')
    expect(src.kind).toBe('upstream')
    expect(src.repo).toBe('supabase/agent-skills')
    expect(src.url).toBe('https://github.com/supabase/agent-skills')
  })

  it('résout security-audit vers le dépôt Cloudflare amont', () => {
    const src = resolveSkillGithubUrl('security-audit')
    expect(src.kind).toBe('upstream')
    expect(src.repo).toBe('cloudflare/security-audit-skill')
    expect(src.url).toBe('https://github.com/cloudflare/security-audit-skill')
  })

  it('résout unslop vers le dépôt officiel heydamir/unslop', () => {
    const src = resolveSkillGithubUrl('unslop')
    expect(src.kind).toBe('upstream')
    expect(src.repo).toBe('heydamir/unslop')
    expect(src.url).toBe('https://github.com/heydamir/unslop')
  })

  it('résout ponytail, caveman et i-have-adhd vers leurs dépôts officiels', () => {
    const ponytail = resolveSkillGithubUrl('ponytail')
    expect(ponytail.kind).toBe('upstream')
    expect(ponytail.repo).toBe('DietrichGebert/ponytail')
    expect(ponytail.url).toBe('https://github.com/DietrichGebert/ponytail')

    const caveman = resolveSkillGithubUrl('caveman')
    expect(caveman.kind).toBe('upstream')
    expect(caveman.repo).toBe('JuliusBrussee/caveman')
    expect(caveman.url).toBe('https://github.com/JuliusBrussee/caveman')

    const adhd = resolveSkillGithubUrl('i-have-adhd')
    expect(adhd.kind).toBe('upstream')
    expect(adhd.repo).toBe('ayghri/i-have-adhd')
    expect(adhd.url).toBe('https://github.com/ayghri/i-have-adhd')
  })

  it('épinglé ponytail, caveman et i-have-adhd avec repo, chemin et commit', () => {
    const lock = skillsLock as {
      skills: Record<string, { source: string; skillPath: string; commit?: string; computedHash?: string }>
    }
    for (const id of ['ponytail', 'caveman', 'i-have-adhd', 'unslop'] as const) {
      const entry = lock.skills[id]
      expect(entry.source).toMatch(/\//)
      expect(entry.skillPath).toMatch(/SKILL\.md$/)
      expect(entry.commit).toMatch(/^[a-f0-9]{40}$/)
      expect(entry.computedHash).toMatch(/^[a-f0-9]{64}$/)
    }
  })

  it('attribue unslop (CC BY 4.0) avec auteur, source et licence', () => {
    const md = readFileSync(join(process.cwd(), 'prisma/skills/unslop/SKILL.md'), 'utf-8')
    expect(md).toMatch(/license:\s*CC-BY-4\.0/)
    expect(md).toContain('Damir Sokolovsky')
    expect(md).toContain('https://github.com/heydamir/unslop')
    expect(md).toContain('https://creativecommons.org/licenses/by/4.0/')
    expect(md).toContain('<!-- arboris-attribution:cc-by-4.0 -->')
  })

  it('épinglé les sources officielles Superpowers, Addy Osmani et gstack', () => {
    const lock = skillsLock as {
      skills: Record<string, { source: string; skillPath: string; commit?: string; computedHash?: string }>
    }
    expect(lock.skills.brainstorming.source).toBe('obra/superpowers')
    expect(lock.skills['context-engineering'].source).toBe('addyosmani/agent-skills')
    expect(lock.skills['gstack-qa'].source).toBe('garrytan/gstack')
    expect(lock.skills['gstack-careful'].source).toBe('garrytan/gstack')
    for (const id of ['brainstorming', 'context-engineering', 'gstack-qa', 'taste-skill', 'expo-router'] as const) {
      expect(lock.skills[id].commit).toMatch(/^[a-f0-9]{40}$/)
      expect(lock.skills[id].computedHash).toMatch(/^[a-f0-9]{64}$/)
    }
  })

  it('attribue les skills Trail of Bits en CC BY-SA 4.0 (share-alike)', () => {
    const md = readFileSync(join(process.cwd(), 'prisma/skills/differential-review/SKILL.md'), 'utf-8')
    expect(md).toMatch(/license:\s*CC-BY-SA-4\.0/)
    expect(md).toContain('Trail of Bits')
    expect(md).toContain('https://github.com/trailofbits/skills')
    expect(md).toContain('https://creativecommons.org/licenses/by-sa/4.0/')
    expect(md).toContain('<!-- arboris-attribution:cc-by-sa-4.0 -->')
    expect(md).toMatch(/share-alike/i)
  })

  it('résout un skill vendor vers la racine du dépôt d’origine', () => {
    const src = resolveSkillGithubUrl(
      'create-table-hook__tanstack-table__packages-react-table-skills-686c19936c82',
    )
    expect(src.kind).toBe('upstream')
    expect(src.repo).toBe('TanStack/table')
    expect(src.url).toBe('https://github.com/TanStack/table')
  })

  it('pointe microsoft/aibast-agents-library (pas une recherche code)', () => {
    const src = resolveSkillGithubUrl(
      'abandonment-analysis__microsoft-aibast-agents-library__solutions-cart-abandonment-recovery-manual-skills-8c2a6bf4f120',
    )
    expect(src.kind).toBe('upstream')
    expect(src.repo).toBe('microsoft/aibast-agents-library')
    expect(src.url).toBe('https://github.com/microsoft/aibast-agents-library')
  })

  it('infère org/repo pour un vendor hors liste SOURCES', () => {
    const src = resolveSkillGithubUrl(
      '1password__nousresearch-hermes-agent__optional-skills-security-8c6b9c4182d0',
    )
    expect(src.kind).toBe('upstream')
    expect(src.repo).toBe('NousResearch/hermes-agent')
    expect(src.url).toBe('https://github.com/NousResearch/hermes-agent')
  })

  it('pointe huggingface/OpenEnv vers openenv/OpenEnv après le renommage', () => {
    const src = resolveSkillGithubUrl(
      'generate-openenv-env__huggingface-openenv__claude-skills-9aaf11ebc6e4',
    )
    expect(src.kind).toBe('upstream')
    expect(src.repo).toBe('openenv/OpenEnv')
    expect(src.url).toBe('https://github.com/openenv/OpenEnv')
  })

  it('bascule sur le miroir Arboris pour un skill local sans source', () => {
    const src = resolveSkillGithubUrl('agent-eval')
    expect(src.kind).toBe('mirror')
    expect(src.repo).toBe('affaan-m/ECC')
    expect(src.url).toContain('/prisma/skills/agent-eval')
  })

  it('épinglé ffmpeg-skill, stitch-site-md et astryx vers leurs dépôts officiels', () => {
    const lock = skillsLock as {
      skills: Record<string, { source: string; skillPath: string; commit?: string; computedHash?: string }>
    }

    expect(resolveSkillGithubUrl('ffmpeg-skill')).toEqual({
      kind: 'upstream',
      repo: 'kajisho5/ffmpeg-skill',
      url: 'https://github.com/kajisho5/ffmpeg-skill',
    })
    expect(lock.skills['ffmpeg-skill']).toMatchObject({
      source: 'kajisho5/ffmpeg-skill',
      skillPath: 'skills/ffmpeg-skill/SKILL.md',
      commit: '738ed63beeaa54e8769c7e771afd0d796ee2ab27',
    })
    expect(lock.skills['ffmpeg-skill'].computedHash).toMatch(/^[a-f0-9]{64}$/)
    const ffmpegMd = readFileSync(join(process.cwd(), 'prisma/skills/ffmpeg-skill/SKILL.md'), 'utf-8')
    expect(ffmpegMd).toMatch(/^name:\s*ffmpeg-skill$/m)
    expect(ffmpegMd).toMatch(/origin:\s*kajisho5/)
    expect(ffmpegMd).not.toMatch(/\.\.\/\.\.\/references\//)
    expect(existsSync(join(process.cwd(), 'prisma/skills/ffmpeg-skill/references/flags.md'))).toBe(true)
    expect(existsSync(join(process.cwd(), 'prisma/skills/ffmpeg-skill/scripts'))).toBe(true)
    expect(existsSync(join(process.cwd(), 'prisma/skills/ffmpeg-skill/templates'))).toBe(true)
    expect(existsSync(join(process.cwd(), 'prisma/skills/ffmpeg-skill/docs'))).toBe(true)

    expect(resolveSkillGithubUrl('stitch-site-md')).toEqual({
      kind: 'upstream',
      repo: 'google-labs-code/stitch-skills',
      url: 'https://github.com/google-labs-code/stitch-skills',
    })
    expect(lock.skills['stitch-site-md']).toMatchObject({
      source: 'google-labs-code/stitch-skills',
      skillPath: 'plugins/stitch-utilities/skills/site-md/SKILL.md',
      commit: '10b1e077b1f59054af29a3bce87988741f4784e3',
    })
    const siteMd = readFileSync(join(process.cwd(), 'prisma/skills/stitch-site-md/SKILL.md'), 'utf-8')
    expect(siteMd).toMatch(/^name:\s*stitch-site-md$/m)
    expect(siteMd).toMatch(/origin:\s*Stitch/)

    expect(resolveSkillGithubUrl('astryx')).toEqual({
      kind: 'upstream',
      repo: 'meta/astryx',
      url: 'https://github.com/meta/astryx',
    })
    expect(lock.skills.astryx).toMatchObject({
      source: 'meta/astryx',
      skillPath: 'plugins/astryx/skills/astryx/SKILL.md',
      commit: '238285f0ce62533c3f270e30ca321181bd2c00c1',
    })
    const astryxMd = readFileSync(join(process.cwd(), 'prisma/skills/astryx/SKILL.md'), 'utf-8')
    expect(astryxMd).toMatch(/^name:\s*astryx$/m)
    expect(astryxMd).toMatch(/origin:\s*Meta/)
  })

  it('épinglé coderabbit-code-review sur skills/coderabbit-review', () => {
    const lock = skillsLock as {
      skills: Record<string, { source: string; skillPath: string; commit?: string }>
    }
    const entry = lock.skills['coderabbit-code-review']
    expect(entry.source).toBe('coderabbitai/skills')
    expect(entry.skillPath).toBe('skills/coderabbit-review/SKILL.md')
    expect(entry.commit).toMatch(/^[a-f0-9]{40}$/)
    const refs = join(process.cwd(), 'prisma/skills/coderabbit-code-review/references')
    for (const file of ['fixes.md', 'local-review.md', 'pr-feedback.md'] as const) {
      expect(existsSync(join(refs, file))).toBe(true)
    }
  })

  it('épinglé python-appservice-deploy sur azure-appservice-deploy (renommage amont)', () => {
    const lock = skillsLock as {
      skills: Record<string, { source: string; skillPath: string; commit?: string }>
    }
    const id =
      'python-appservice-deploy__microsoft-github-copilot-for-azure__plugins-azure-skills-skills-58d6012825c6'
    const entry = lock.skills[id]
    expect(entry.source).toBe('microsoft/GitHub-Copilot-for-Azure')
    expect(entry.skillPath).toBe('plugins/azure-skills/skills/azure-appservice-deploy/SKILL.md')
  })

  it('convex-auth n’a plus un origin code dans le YAML', () => {
    const md = readFileSync(join(process.cwd(), 'prisma/skills/convex-auth/SKILL.md'), 'utf-8')
    expect(md).not.toMatch(/origin:\s*env\.PASSKEY_ORIGIN/)
    const fm = md.slice(3, md.indexOf('\n---', 3))
    expect(fm).not.toMatch(/^[ \t]*origin:/m)
  })

  it('pointe les skills Yunt vers le catalogue Academy (pas affaan-m/ECC)', () => {
    for (const id of [
      'yunt-docker-compose',
      'yunt-docker-containers',
      'yunt-docker-fundamentals',
      'yunt-docker-images-build',
      'yunt-docker-volumes-networks',
    ]) {
      const src = resolveSkillGithubUrl(id)
      expect(src.kind).toBe('site')
      expect(src.repo).toBe('academy.yunt.fr')
      expect(src.url).toBe('https://academy.yunt.fr/dashboard/catalogue')
    }
  })
})
