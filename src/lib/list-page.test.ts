import { describe, expect, it } from 'vitest'
import { sliceForLoadMore } from './list-page'

describe('sliceForLoadMore', () => {
  it('découpe une liste et indique le reliquat', () => {
    const items = Array.from({ length: 25 }, (_, i) => i)
    const first = sliceForLoadMore(items, 12, 12)
    expect(first.visible).toHaveLength(12)
    expect(first.remaining).toBe(13)
    expect(first.hasMore).toBe(true)
    expect(first.nextCount).toBe(24)

    const second = sliceForLoadMore(items, first.nextCount, 12)
    expect(second.visible).toHaveLength(24)
    expect(second.remaining).toBe(1)
    expect(second.nextCount).toBe(25)

    const last = sliceForLoadMore(items, 25, 12)
    expect(last.hasMore).toBe(false)
    expect(last.remaining).toBe(0)
  })
})
