import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildCatalogManifest } from '#/lib/catalog-manifest'
import type { SkillSeed } from '../../prisma/catalog-data'
import { resetRateLimitBuckets } from './rate-limit.server'

vi.mock('./skill-markdown.server', () => ({
  loadSkillMarkdown: vi.fn(),
}))

import { loadSkillMarkdown } from './skill-markdown.server'
import { invalidateCatalogCache, setCatalogManifestOverride } from './catalog.server'
import { handleMcpRequest, MCP_RATE_LIMIT } from './mcp.server'

const category = {
  id: 'security',
  labelFr: 'Sécu',
  labelEn: 'Sec',
  color: '#0D9488',
  icon: 'shield',
}

function skillSeed(over: Partial<SkillSeed> & { id: string }): SkillSeed {
  return {
    cat: 'security',
    icon: 'shield-check',
    score: 90,
    securityRecommendation: 'SAFE',
    scannedAt: '2026-01-01T00:00:00.000Z',
    publisher: 'Arboris',
    stacks: ['ts'],
    tech: ['ts', 'guard'],
    compat: ['Cursor'],
    tag: { fr: 'Garde', en: 'Guard' },
    act: { fr: 'filtre', en: 'filters' },
    does: { fr: ['a'], en: ['a'] },
    triggers: { fr: ['b'], en: ['b'] },
    securityReportJson: null,
    ...over,
  }
}

beforeEach(() => {
  setCatalogManifestOverride(
    buildCatalogManifest({
      generatedAt: '2026-01-02T00:00:00.000Z',
      categories: [category],
      stacks: [
        {
          id: 'ts',
          label: 'TypeScript',
          icon: 'code',
          color: '#3178C6',
          briefFr: 'ts',
          briefEn: 'ts',
        },
      ],
      skills: [skillSeed({ id: 'gateguard' })],
      commands: [],
      collections: [
        {
          id: 'sonar',
          icon: 'broadcast',
          color: '#0D9488',
          labelFr: 'Sonar',
          labelEn: 'Sonar',
          briefFr: 'b',
          briefEn: 'b',
          kind: 'pack',
          skillIds: ['gateguard'],
          commandIds: [],
          sort: 0,
        },
      ],
    }),
  )
  vi.mocked(loadSkillMarkdown).mockResolvedValue('---\nlicense: MIT\n---\n# Gateguard\n')
})

afterEach(() => {
  resetRateLimitBuckets()
  setCatalogManifestOverride(null)
  invalidateCatalogCache()
})

const MCP_HEADERS = {
  Accept: 'application/json, text/event-stream',
  'Content-Type': 'application/json',
}

async function mcpRpc(method: string, params?: unknown, extra?: { ip?: string }) {
  const body: Record<string, unknown> = { jsonrpc: '2.0', id: 1, method }
  if (params !== undefined) body.params = params
  return handleMcpRequest(
    new Request('http://localhost/mcp', {
      method: 'POST',
      headers: {
        ...MCP_HEADERS,
        'x-forwarded-for': extra?.ip ?? '203.0.113.10',
      },
      body: JSON.stringify(body),
    }),
    { rateLimit: extra?.ip ? { limit: 2, windowMs: 60_000 } : MCP_RATE_LIMIT },
  )
}

async function rpcResult(method: string, params?: unknown) {
  const res = await mcpRpc(method, params)
  expect(res.status).toBe(200)
  const json = (await res.json()) as {
    result?: { content?: Array<{ text?: string }>; tools?: Array<{ name: string }> }
  }
  return json.result
}

describe('handleMcpRequest', () => {
  it('répond au preflight CORS', async () => {
    const res = await handleMcpRequest(
      new Request('http://localhost/mcp', { method: 'OPTIONS' }),
    )
    expect(res.status).toBe(204)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*')
    expect(res.headers.get('Access-Control-Allow-Methods')).toMatch(/POST/)
  })

  it('initialize puis tools/list expose les 5 outils', async () => {
    const init = await mcpRpc('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'test', version: '0.0.0' },
    })
    expect(init.status).toBe(200)

    const listed = await rpcResult('tools/list')
    const names = listed?.tools?.map((tool) => tool.name).sort()
    expect(names).toEqual([
      'get_collection',
      'get_skill',
      'list_collections',
      'recommend_skills',
      'search_skills',
    ])
  })

  it('search_skills / recommend_skills / get_skill / list_collections / get_collection', async () => {
    const search = await rpcResult('tools/call', {
      name: 'search_skills',
      arguments: { query: 'garde', limit: 5 },
    })
    const searchPayload = JSON.parse(search?.content?.[0]?.text ?? '{}') as { skills: Array<{ id: string }> }
    expect(searchPayload.skills[0]?.id).toBe('gateguard')

    const rec = await rpcResult('tools/call', {
      name: 'recommend_skills',
      arguments: { stack: 'ts' },
    })
    const recPayload = JSON.parse(rec?.content?.[0]?.text ?? '{}') as { stacks: string[] }
    expect(recPayload.stacks).toContain('ts')

    const skill = await rpcResult('tools/call', {
      name: 'get_skill',
      arguments: { id: 'gateguard' },
    })
    const skillPayload = JSON.parse(skill?.content?.[0]?.text ?? '{}') as {
      id: string
      license: string | null
      skillMd: string
    }
    expect(skillPayload.id).toBe('gateguard')
    expect(skillPayload.license).toBe('MIT')
    expect(skillPayload.skillMd).toContain('# Gateguard')

    vi.mocked(loadSkillMarkdown).mockResolvedValueOnce(null)
    const generated = await rpcResult('tools/call', {
      name: 'get_skill',
      arguments: { id: 'gateguard' },
    })
    const generatedPayload = JSON.parse(generated?.content?.[0]?.text ?? '{}') as { skillMd: string }
    expect(generatedPayload.skillMd).toContain('name: gateguard')
    expect(generatedPayload.skillMd).not.toMatch(/<!DOCTYPE html/i)

    const cols = await rpcResult('tools/call', { name: 'list_collections', arguments: {} })
    const colsPayload = JSON.parse(cols?.content?.[0]?.text ?? '{}') as {
      collections: Array<{ id: string }>
    }
    expect(colsPayload.collections[0]?.id).toBe('sonar')

    const col = await rpcResult('tools/call', {
      name: 'get_collection',
      arguments: { id: 'sonar' },
    })
    const colPayload = JSON.parse(col?.content?.[0]?.text ?? '{}') as { id: string }
    expect(colPayload.id).toBe('sonar')
  })

  it('rate-limite par IP (429)', async () => {
    const first = await mcpRpc('ping', undefined, { ip: '198.51.100.9' })
    const second = await mcpRpc('ping', undefined, { ip: '198.51.100.9' })
    expect(first.status).not.toBe(429)
    expect(second.status).not.toBe(429)
    const third = await mcpRpc('ping', undefined, { ip: '198.51.100.9' })
    expect(third.status).toBe(429)
    expect(third.headers.get('Retry-After')).toBeTruthy()

    const otherIp = await mcpRpc('ping', undefined, { ip: '198.51.100.10' })
    expect(otherIp.status).not.toBe(429)
  })
})
