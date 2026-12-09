import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import Icon from '#/components/Icon'
import PageShell from '#/components/PageShell'
import { publicHtmlCacheHeaders } from '#/lib/http-cache'
import { seoHead, webPageJsonLd } from '#/lib/seo'
import { SITE_URL } from '#/lib/site'

const TITLE = 'Serveur MCP public'
const DESCRIPTION =
  'Endpoint MCP lecture seule d’Arboris : chercher et recommander des skills sans compte. Config Cursor, Claude Code et VS Code.'

export const Route = createFileRoute('/mcp-docs')({
  headers: publicHtmlCacheHeaders,
  head: () =>
    seoHead({
      title: TITLE,
      path: '/mcp-docs',
      description: DESCRIPTION,
      breadcrumbs: [
        { name: 'Accueil', path: '/' },
        { name: 'MCP', path: '/mcp-docs' },
      ],
      jsonLd: webPageJsonLd({
        path: '/mcp-docs',
        name: TITLE,
        description: DESCRIPTION,
        dateModified: '2026-12-09',
      }),
    }),
  component: McpDocsPage,
})

function usePublicOrigin(): string {
  const [origin, setOrigin] = useState(SITE_URL)
  useEffect(() => {
    setOrigin(window.location.origin)
  }, [])
  return origin.replace(/\/$/, '')
}

function CodeBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="mt-3">
      <p className="mb-1.5 font-mono text-[11.5px] uppercase tracking-wide text-[var(--text-3)]">{label}</p>
      <pre className="overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 font-mono text-[12.5px] leading-relaxed text-[var(--text-1)]">
        {value}
      </pre>
    </div>
  )
}

export function McpDocsPage() {
  const origin = usePublicOrigin()
  const mcpUrl = `${origin}/mcp`
  const cursorJson = `{
  "mcpServers": {
    "arboris": {
      "url": "${mcpUrl}"
    }
  }
}`
  const vscodeJson = `{
  "servers": {
    "arboris": {
      "type": "http",
      "url": "${mcpUrl}"
    }
  }
}`

  return (
    <PageShell className="pt-6 pb-20">
      <nav
        className="mb-[26px] flex flex-wrap items-center gap-2 text-[13px] text-[var(--text-3)]"
        aria-label="Fil d’Ariane"
      >
        <Link to="/" className="cursor-pointer text-[var(--text-2)] transition-colors hover:text-[var(--text-1)]">
          Accueil
        </Link>
        <Icon name="caret-right" size={12} />
        <span className="text-[var(--text-2)]" aria-current="page">
          MCP
        </span>
      </nav>

      <header className="max-w-[720px] pb-8">
        <div className="mb-5 inline-flex h-7 items-center gap-1.5 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 font-mono text-[11.5px] leading-none text-[var(--text-1)]">
          <span className="grid size-[13px] shrink-0 place-items-center">
            <Icon name="broadcast" bold size={13} />
          </span>
          <span>MCP public</span>
        </div>
        <h1 className="mb-3.5 font-display text-[36px] font-semibold leading-[1.08] tracking-[-0.025em] sm:text-[40px]">
          Serveur MCP Arboris
        </h1>
        <p className="text-[17px] leading-relaxed text-[var(--text-2)]">
          Un endpoint MCP en lecture seule, sans compte, pour que Cursor, Claude Code ou VS Code
          cherchent et recommandent des skills du catalogue. Gratuit. Aucune base Neon : le serveur
          lit le manifeste statique.
        </p>
      </header>

      <div className="max-w-[720px] space-y-10 text-[15.5px] leading-relaxed text-[var(--text-2)]">
        <section>
          <h2 className="mb-2 font-display text-[22px] font-semibold text-[var(--text-1)]">Endpoint</h2>
          <p>
            Transport <strong className="font-medium text-[var(--text-1)]">Streamable HTTP</strong>,
            URL :{' '}
            <code className="font-mono text-[13.5px] text-[var(--text-1)]">{mcpUrl}</code>
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5">
            <li>Pas d’authentification, pas d’écriture</li>
            <li>Outils : search_skills, recommend_skills, get_skill, list_collections, get_collection</li>
            <li>
              Handshake Streamable HTTP : <code className="font-mono text-[13.5px]">initialize</code> renvoie{' '}
              <code className="font-mono text-[13.5px]">Mcp-Session-Id</code> (mode stateless côté serveur :
              l’id est accepté puis ignoré). GET = 405 (pas de SSE long). DELETE = 200.{' '}
              <code className="font-mono text-[13.5px]">notifications/initialized</code> → 202.
            </li>
            <li>Protocoles : 2025-06-18 et 2025-03-26</li>
            <li>Limitation de débit simple par IP (en mémoire, par instance)</li>
          </ul>
        </section>

        <section>
          <h2 className="mb-2 font-display text-[22px] font-semibold text-[var(--text-1)]">Cursor</h2>
          <p>
            Fichier <code className="font-mono text-[13.5px]">.cursor/mcp.json</code> à la racine du
            projet (ou Settings → MCP). Transport HTTP, sans headers :
          </p>
          <CodeBlock label=".cursor/mcp.json" value={cursorJson} />
          <p className="mt-3">
            Recharge MCP dans Cursor après enregistrement. L’URL doit être exactement{' '}
            <code className="font-mono text-[13.5px]">{mcpUrl}</code> (prod publique). Les previews
            Vercel protégées (401) ne se chargent pas dans Cursor.
          </p>
        </section>

        <section>
          <h2 className="mb-2 font-display text-[22px] font-semibold text-[var(--text-1)]">Claude Code</h2>
          <CodeBlock
            label="Terminal"
            value={`claude mcp add --transport http arboris ${mcpUrl}`}
          />
        </section>

        <section>
          <h2 className="mb-2 font-display text-[22px] font-semibold text-[var(--text-1)]">VS Code</h2>
          <p>
            Fichier <code className="font-mono text-[13.5px]">.vscode/mcp.json</code> :
          </p>
          <CodeBlock label=".vscode/mcp.json" value={vscodeJson} />
        </section>

        <section>
          <h2 className="mb-2 font-display text-[22px] font-semibold text-[var(--text-1)]">Client générique</h2>
          <p>
            POST JSON-RPC 2.0 sur <code className="font-mono text-[13.5px]">{mcpUrl}</code> avec{' '}
            <code className="font-mono text-[13.5px]">Accept: application/json, text/event-stream</code> et{' '}
            <code className="font-mono text-[13.5px]">Content-Type: application/json</code>. Après{' '}
            <code className="font-mono text-[13.5px]">initialize</code>, renvoyer{' '}
            <code className="font-mono text-[13.5px]">Mcp-Session-Id</code> et{' '}
            <code className="font-mono text-[13.5px]">MCP-Protocol-Version</code>. Méthodes :{' '}
            <code className="font-mono text-[13.5px]">initialize</code>,{' '}
            <code className="font-mono text-[13.5px]">notifications/initialized</code>,{' '}
            <code className="font-mono text-[13.5px]">tools/list</code>,{' '}
            <code className="font-mono text-[13.5px]">tools/call</code>.
          </p>
        </section>

        <section>
          <h2 className="mb-2 font-display text-[22px] font-semibold text-[var(--text-1)]">Préviews Vercel</h2>
          <p>
            Si la preview est protégée par Vercel Authentication, un navigateur peut passer avec un
            lien de partage. Un client MCP (Cursor, Claude Code) n’envoie en général pas ce cookie :
            il recevra une page HTML de login au lieu du JSON-RPC. Pour tester hors prod, le plus
            sûr est un{' '}
            <strong className="font-medium text-[var(--text-1)]">Protection Bypass</strong> (en-tête{' '}
            <code className="font-mono text-[13.5px]">x-vercel-protection-bypass</code>) configuré
            par le propriétaire du projet — sans changer les réglages depuis cette page.
          </p>
        </section>
      </div>
    </PageShell>
  )
}
