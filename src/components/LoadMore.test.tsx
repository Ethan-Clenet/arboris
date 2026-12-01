// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LoadMore } from './LoadMore'

describe('LoadMore', () => {
  it('n’affiche rien s’il n’y a plus rien à charger', () => {
    const { container } = render(
      <LoadMore
        hasMore={false}
        remaining={0}
        loading={false}
        label="Charger plus"
        remainingLabel="0 restant"
        busyLabel="…"
        onLoadMore={() => {}}
      />,
    )
    expect(container.textContent).toBe('')
  })

  it('déclenche onLoadMore au clic, avec href crawlable', async () => {
    const user = userEvent.setup()
    const onLoadMore = vi.fn()
    render(
      <LoadMore
        hasMore
        remaining={12}
        loading={false}
        autoLoad={false}
        label="Charger plus"
        remainingLabel="12 restants"
        busyLabel="Chargement"
        href="/skills?page=2"
        onLoadMore={onLoadMore}
      />,
    )
    const link = screen.getByRole('link', { name: /charger plus/i })
    expect(link.getAttribute('href')).toBe('/skills?page=2')
    await user.click(link)
    expect(onLoadMore).toHaveBeenCalledTimes(1)
  })
})
