/** Taille des lots « charger plus » pour /commands et /collections. */
export const COMMANDS_PAGE_SIZE = 12
export const COLLECTIONS_PAGE_SIZE = 12

export function sliceForLoadMore<T>(
  items: T[],
  visibleCount: number,
  pageSize: number,
): { visible: T[]; remaining: number; hasMore: boolean; nextCount: number } {
  const size = Math.max(1, pageSize)
  const count = Math.min(Math.max(size, visibleCount), items.length)
  const remaining = Math.max(0, items.length - count)
  return {
    visible: items.slice(0, count),
    remaining,
    hasMore: remaining > 0,
    nextCount: Math.min(items.length, count + size),
  }
}
