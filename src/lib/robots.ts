/** Corps de /robots.txt — Google/Bing sur les URLs indexables, crawlers agressifs bloqués. */

const DISALLOWED_PATHS = [
  '/cli/',
  '/_serverFn',
  '/_build',
  '/catalog/skills/',
] as const

/** `/mcp` (JSON-RPC) hors index ; `/mcp-docs` reste crawlable (préfixe plus long). */
const MCP_RULES = ['Allow: /mcp-docs', 'Disallow: /mcp'] as const

const SEARCH_BOTS = ['Googlebot', 'Google-InspectionTool', 'Bingbot', 'DuckDuckBot'] as const

const BLOCKED_BOTS = [
  'GPTBot',
  'Google-Extended',
  'CCBot',
  'anthropic-ai',
  'ClaudeBot',
  'Claude-Web',
  'Bytespider',
  'Amazonbot',
  'PetalBot',
  'AhrefsBot',
  'SemrushBot',
  'DotBot',
  'MJ12bot',
  'DataForSeoBot',
  'BLEXBot',
  'meta-externalagent',
  'FacebookBot',
  'Applebot-Extended',
] as const

function disallowBlock(): string {
  return [...DISALLOWED_PATHS.map((path) => `Disallow: ${path}`), ...MCP_RULES].join('\n')
}

/**
 * Googlebot / Bing : hubs + fiches indexables.
 * Les ids hashés `base__repo__hash` sont noindex (voir isIndexableSkill) :
 * on les retire du crawl via wildcard, le sitemap reste la source d’indexation.
 */
function searchBotBlock(): string {
  return [
    'Allow: /',
    disallowBlock(),
    'Disallow: /skills/*__*',
  ].join('\n')
}

export function robotsDocument(siteUrl: string): string {
  const searchSections = SEARCH_BOTS.map(
    (name) => `User-agent: ${name}\n${searchBotBlock()}`,
  ).join('\n\n')

  const blockedSections = BLOCKED_BOTS.map(
    (name) => `User-agent: ${name}\nDisallow: /`,
  ).join('\n\n')

  return `${searchSections}

User-agent: *
Allow: /
${disallowBlock()}
Disallow: /skills/*__*

${blockedSections}

# Indexation : soumettre le sitemap index dans Google Search Console
# https://search.google.com/search-console
# Enfants : /sitemap-static.xml, /sitemap-commands.xml,
# /sitemap-collections.xml, /sitemap-skills.xml
# Le sitemap ne liste que les fiches indexables (score ≥ 70, id sans __).

Sitemap: ${siteUrl}/sitemap.xml
`
}
