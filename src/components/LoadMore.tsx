import { useEffect, useRef } from 'react'
import { Button } from '#/components/Button'

export function LoadMore({
  hasMore,
  remaining,
  loading,
  label,
  remainingLabel,
  busyLabel,
  href,
  autoLoad = true,
  onLoadMore,
}: {
  hasMore: boolean
  remaining: number
  loading: boolean
  label: string
  remainingLabel: string
  busyLabel: string
  href?: string
  autoLoad?: boolean
  onLoadMore: () => void
}) {
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!autoLoad || !hasMore || loading) return
    const node = sentinelRef.current
    if (!node || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onLoadMore()
      },
      { rootMargin: '480px 0px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [autoLoad, hasMore, loading, onLoadMore])

  if (!hasMore && !loading) return null

  return (
    <div className="mt-5 flex flex-col items-center gap-2">
      <div
        ref={sentinelRef}
        className="h-px w-full"
        aria-hidden
      />
      <p className="sr-only" aria-live="polite">
        {loading ? busyLabel : remainingLabel}
      </p>
      {href ? (
        <a
          href={href}
          aria-busy={loading}
          onClick={(event) => {
            event.preventDefault()
            if (!loading) onLoadMore()
          }}
          className="inline-flex h-10 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-[13px] font-medium text-[var(--text-1)] hover:bg-[var(--surface-hover)]"
        >
          {loading ? busyLabel : `${label}${remaining > 0 ? ` · ${remainingLabel}` : ''}`}
        </a>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading}
          aria-busy={loading}
          onClick={() => {
            if (!loading) onLoadMore()
          }}
        >
          {loading ? busyLabel : `${label}${remaining > 0 ? ` · ${remainingLabel}` : ''}`}
        </Button>
      )}
    </div>
  )
}
