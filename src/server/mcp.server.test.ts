import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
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
        {
          id: 'next',
          label: 'Next.js',
          icon: 'code',
          color: '#000000',
          briefFr: 'next',
          briefEn: 'next',
        },
      ],
      skills: [
        skillSeed({ id: 'gateguard' }),
        skillSeed({ id: 'next-app-router', stacks: ['next', 'react'], tech: ['next'] }),
      ],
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

  it('initialize puis tools/list expose les 5 outils et leurs inputSchema', async () => {
    const init = await mcpRpc('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'test', version: '0.0.0' },
    })
    expect(init.status).toBe(200)

    const listed = await rpcResult('tools/list')
    type ToolSchema = {
      name: string
      inputSchema?: {
        type?: string
        properties?: Record<string, { type?: string | string[]; items?: { type?: string } }>
        required?: string[]
      }
    }
    const tools = listed?.tools as ToolSchema[] | undefined
    const byName = Object.fromEntries((tools ?? []).map((tool) => [tool.name, tool]))
    expect(Object.keys(byName).sort()).toEqual([
      'get_collection',
      'get_skill',
      'list_collections',
      'recommend_skills',
      'search_skills',
    ])

    expect(byName.search_skills.inputSchema?.type).toBe('object')
    expect(byName.search_skills.inputSchema?.properties).toEqual(
      expect.objectContaining({
        query: expect.objectContaining({ type: 'string' }),
        collection: expect.objectContaining({ type: 'string' }),
        tags: expect.objectContaining({ type: 'array' }),
        limit: expect.objectContaining({ type: 'integer' }),
      }),
    )
    expect(byName.search_skills.inputSchema?.required ?? []).toEqual([])

    expect(byName.recommend_skills.inputSchema?.properties).toEqual(
      expect.objectContaining({
        stack: expect.objectContaining({ type: 'string' }),
        packageJson: expect.objectContaining({ type: 'string' }),
        limit: expect.objectContaining({ type: 'integer' }),
        includeEssentials: expect.objectContaining({ type: 'boolean' }),
        includeCommands: expect.objectContaining({ type: 'boolean' }),
      }),
    )
    expect(byName.recommend_skills.inputSchema?.required ?? []).toEqual([])

    expect(byName.get_skill.inputSchema?.properties).toEqual(
      expect.objectContaining({ id: expect.objectContaining({ type: 'string' }) }),
    )
    expect(byName.get_skill.inputSchema?.required).toEqual(['id'])

    expect(byName.get_collection.inputSchema?.properties).toEqual(
      expect.objectContaining({ id: expect.objectContaining({ type: 'string' }) }),
    )
    expect(byName.get_collection.inputSchema?.required).toEqual(['id'])

    expect(byName.list_collections.inputSchema?.type).toBe('object')
    expect(Object.keys(byName.list_collections.inputSchema?.properties ?? {})).toEqual([])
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

    const recNext = await rpcResult('tools/call', {
      name: 'recommend_skills',
      arguments: {
        packageJson: JSON.stringify({
          name: 'app',
          dependencies: { next: '16.4.6', react: '19.0.0', 'react-dom': '19.0.0' },
          devDependencies: { typescript: '5.6.0' },
        }),
      },
    })
    const recNextPayload = JSON.parse(recNext?.content?.[0]?.text ?? '{}') as {
      stacks: string[]
      skills: Array<{ id: string }>
    }
    expect(recNextPayload.stacks).toEqual(expect.arrayContaining(['next', 'ts']))
    expect(recNextPayload.skills.map((skill) => skill.id)).toContain('next-app-router')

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

  it('handshake Streamable HTTP : session, protocoles, initialized 202, GET 405, DELETE', async () => {
    const initJune = await mcpRpc('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'cursor', version: '1' },
    })
    expect(initJune.status).toBe(200)
    const session = initJune.headers.get('mcp-session-id')
    expect(session).toMatch(/^[0-9a-f-]{8,}/i)
    const juneJson = (await initJune.json()) as { result?: { protocolVersion?: string } }
    expect(juneJson.result?.protocolVersion).toBe('2025-06-18')

    const initMarch = await mcpRpc('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'test', version: '0' },
    })
    expect(initMarch.status).toBe(200)
    expect(initMarch.headers.get('mcp-session-id')).toBeTruthy()
    const marchJson = (await initMarch.json()) as { result?: { protocolVersion?: string } }
    expect(marchJson.result?.protocolVersion).toBe('2025-03-26')

    const initialized = await handleMcpRequest(
      new Request('http://localhost/mcp', {
        method: 'POST',
        headers: {
          ...MCP_HEADERS,
          'mcp-session-id': session ?? '',
          'mcp-protocol-version': '2025-06-18',
        },
        body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
      }),
    )
    expect(initialized.status).toBe(202)

    const get = await handleMcpRequest(
      new Request('http://localhost/mcp', {
        method: 'GET',
        headers: { Accept: 'text/event-stream', 'mcp-session-id': session ?? '' },
      }),
    )
    expect(get.status).toBe(405)
    expect(get.headers.get('Allow') ?? '').toMatch(/POST/)

    const del = await handleMcpRequest(
      new Request('http://localhost/mcp', {
        method: 'DELETE',
        headers: { 'mcp-session-id': session ?? '' },
      }),
    )
    expect(del.status).toBe(200)
  })

  it('client SDK Streamable HTTP : connect, session, tools/list (GET 405 ignoré)', async () => {
    const transport = new StreamableHTTPClientTransport(new URL('http://localhost/mcp'), {
      fetch: async (input, init) => {
        const request = new Request(input, init)
        request.headers.set('x-forwarded-for', '203.0.113.77')
        return handleMcpRequest(request)
      },
    })
    const client = new Client({ name: 'sdk-test', version: '0.0.0' })
    await client.connect(transport)
    expect(transport.sessionId).toMatch(/^[0-9a-f-]{8,}/i)
    const listed = await client.listTools()
    expect(listed.tools.map((tool) => tool.name).sort()).toEqual([
      'get_collection',
      'get_skill',
      'list_collections',
      'recommend_skills',
      'search_skills',
    ])
    await client.close()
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
