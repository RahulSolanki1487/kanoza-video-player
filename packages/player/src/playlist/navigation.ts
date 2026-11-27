export interface Position { page: number; index: number }

/**
 * Where "next" leads from `pos`: the next item on the page, else the first item of the next page.
 * Returns null at the very end.
 */
export function nextPosition(pos: Position, itemsOnPage: number, totalPages: number): Position | null {
  if (pos.index + 1 < itemsOnPage) return { page: pos.page, index: pos.index + 1 };
  if (pos.page < totalPages) return { page: pos.page + 1, index: 0 };
  return null;
}

/** Where "previous" leads: the previous item, else the last item of the previous page (index -1 = last). */
export function previousPosition(pos: Position): Position | null {
  if (pos.index > 0) return { page: pos.page, index: pos.index - 1 };
  if (pos.page > 1) return { page: pos.page - 1, index: -1 };
  return null;
}
