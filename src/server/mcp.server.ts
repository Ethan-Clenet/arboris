import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { z } from 'zod'
import { buildSkillMarkdown } from '#/lib/catalog'
import {
  buildGetSkillResult,
  getCollection,
  listCollections,
  recommendSkills,
  searchSkills,
} from '#/lib/mcp-catalog'
import { resolveSkillGithubUrl } from '#/lib/skill-github'
import { loadCatalog, loadSkill } from './catalog.server'
import { loadSkillMarkdown } from './skill-markdown.server'
import { assertRateLimit, type RateLimitOptions } from './rate-limit.server'

export const MCP_RATE_LIMIT: RateLimitOptions = { limit: 60, windowMs: 60_000 }

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, Accept, MCP-Session-Id, MCP-Protocol-Version, Last-Event-ID',
  'Access-Control-Expose-Headers': 'MCP-Session-Id, MCP-Protocol-Version',
  'Access-Control-Max-Age': '86400',
}

export type HandleMcpOptions = {
  rateLimit?: RateLimitOptions
}

function jsonText(payload: unknown): { content: Array<{ type: 'text'; text: string }> } {
  return { content: [{ type: 'text', text: JSON.stringify(payload) }] }
}

function mcpClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  return request.headers.get('x-real-ip')?.trim() || request.headers.get('cf-connecting-ip')?.trim() || 'unknown'
}

function withCors(response: Response): Response {
  const headers = new Headers(response.headers)
  for (const [key, value] of Object.entries(CORS)) headers.set(key, value)
  headers.set('Cache-Control', 'no-store')
  headers.set('X-Robots-Tag', 'noindex, nofollow')
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}

function mcpPreflightResponse(): Response {
  return new Response(null, { status: 204, headers: { ...CORS, 'Cache-Control': 'no-store' } })
}

function isInitializePayload(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false
  return (payload as { method?: unknown }).method === 'initialize'
}

function withSessionHeader(response: Response, sessionId: string | undefined): Response {
  if (!sessionId) return response
  const headers = new Headers(response.headers)
  headers.set('Mcp-Session-Id', sessionId)
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

function mcpGetNotSupported(): Response {
  return withCors(
    new Response(null, {
      status: 405,
      headers: { Allow: 'POST, DELETE, OPTIONS', 'Cache-Control': 'no-store' },
    }),
  )
}

function mcpDeleteOk(): Response {
  return withCors(new Response(null, { status: 200, headers: { 'Cache-Control': 'no-store' } }))
}

function mcpCatalogFetchHeaders(request: Request): HeadersInit | undefined {
  const headers: Record<string, string> = {}
  const cookie = request.headers.get('cookie')
  if (cookie) headers.cookie = cookie
  const bypass = request.headers.get('x-vercel-protection-bypass')
  if (bypass) headers['x-vercel-protection-bypass'] = bypass
  return Object.keys(headers).length ? headers : undefined
}

function createArborisMcpServer(fetchHeaders?: HeadersInit): McpServer {
  const server = new McpServer(
    { name: 'arboris', version: '1.0.0' },
    { capabilities: { tools: {} } },
  )

  const readOnly = { readOnlyHint: true, openWorldHint: false } as const

  server.registerTool(
    'search_skills',
    {
      title: 'Search skills',
      description:
        'Search the Arboris skill catalog (static manifest, no account). Filter by free text, collection id, and tags (tech/stack). Compact results.',
      inputSchema: {
        query: z.string().optional().describe('Free-text query (id, title, tag, tech, stack)'),
        collection: z.string().optional().describe('Collection id to restrict results'),
        tags: z.array(z.string()).optional().describe('Tech or stack tags; all must match'),
        limit: z.number().int().min(1).max(20).optional().describe('Max hits (default 8, max 20)'),
      },
      annotations: readOnly,
    },
    async (args) => jsonText(searchSkills(await loadCatalog(), args)),
  )

  server.registerTool(
    'recommend_skills',
    {
      title: 'Recommend skills',
      description:
        'Recommend catalog skills from a stack name (CLI aliases: react, ts, node.js…) or a pasted package.json. Read-only.',
      inputSchema: {
        stack: z.string().optional().describe('Stack name or id (next, next.js, react, TypeScript…)'),
        packageJson: z.string().optional().describe('Raw package.json text to detect dependencies'),
        limit: z.number().int().min(1).max(20).optional().describe('Max hits (default 8, max 20)'),
        includeEssentials: z
          .boolean()
          .optional()
          .describe('Include economie-de-tokens + methode-dev-agentique (+ ship-safely) in essentials (default true)'),
        includeCommands: z.boolean().optional().describe('Also return command ids from matching packs'),
      },
      annotations: readOnly,
    },
    async (args) => jsonText(recommendSkills(await loadCatalog(), args)),
  )

  server.registerTool(
    'get_skill',
    {
      title: 'Get skill',
      description:
        'Return compact metadata, SKILL.md, source URL, license and attribution for one skill id. Read-only.',
      inputSchema: {
        id: z.string().min(1).describe('Catalog skill id'),
      },
      annotations: readOnly,
    },
    async ({ id }) => {
      const skill = await loadSkill(id)
      const staticMd = skill ? await loadSkillMarkdown(id, { fetchHeaders }) : null
      const skillMd = staticMd ?? (skill ? buildSkillMarkdown(skill, 'fr') : null)
      const source = skill ? resolveSkillGithubUrl(id) : null
      return jsonText(buildGetSkillResult({ skill, skillMd, source, id }))
    },
  )

  server.registerTool(
    'list_collections',
    {
      title: 'List collections',
      description: 'List Arboris collections with label, kind, skill and command counts. Compact. Read-only.',
      inputSchema: {},
      annotations: readOnly,
    },
    async () => jsonText(listCollections(await loadCatalog())),
  )

  server.registerTool(
    'get_collection',
    {
      title: 'Get collection',
      description: 'Return one collection: brief, skill ids/titles, command ids. Read-only.',
      inputSchema: {
        id: z.string().min(1).describe('Collection id'),
      },
      annotations: readOnly,
    },
    async ({ id }) => jsonText(getCollection(await loadCatalog(), id)),
  )

  return server
}

export async function handleMcpRequest(
  request: Request,
  opts: HandleMcpOptions = {},
): Promise<Response> {
  if (request.method === 'OPTIONS') return mcpPreflightResponse()
  if (request.method === 'GET') return mcpGetNotSupported()
  if (request.method === 'DELETE') return mcpDeleteOk()

  const rateLimit = opts.rateLimit ?? MCP_RATE_LIMIT
  try {
    assertRateLimit(`mcp:${mcpClientIp(request)}`, rateLimit)
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'error'
    if (msg === 'rate_limited') {
      return withCors(
        new Response(JSON.stringify({ error: 'rate_limited' }), {
          status: 429,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Retry-After': String(Math.ceil(rateLimit.windowMs / 1000)),
          },
        }),
      )
    }
    throw err
  }

  let initSessionId: string | undefined
  if (request.method === 'POST') {
    try {
      const peek: unknown = await request.clone().json()
      if (isInitializePayload(peek)) initSessionId = crypto.randomUUID()
    } catch {
      // le transport parse le body ; un JSON invalide y produit l’erreur protocolaire
    }
  }

  const server = createArborisMcpServer(mcpCatalogFetchHeaders(request))
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  })
  try {
    await server.connect(transport)
    const response = await transport.handleRequest(request)
    return withCors(withSessionHeader(response, initSessionId))
  } finally {
    await transport.close().catch(() => undefined)
    await server.close().catch(() => undefined)
  }
}
