/** Page numbers to show, with `null` for a gap: 1 … 4 5 6 … 20. */
export function pageWindow(current: number, totalPages: number, span = 1): (number | null)[] {
  if (totalPages <= 1) return [1];
  const out: (number | null)[] = [];
  const add = (n: number | null) => {
    if (n === null && out[out.length - 1] === null) return;
    out.push(n);
  };
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - current) <= span) add(p);
    else add(null);
  }
  return out;
}

export function totalPages(totalCount: number, pageSize: number): number {
  return Math.max(1, Math.ceil(totalCount / Math.max(1, pageSize)));
}

/** "1–10 of 24" */
export function rangeLabel(page: number, pageSize: number, totalCount: number): string {
  if (totalCount === 0) return '0 videos';
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, totalCount);
  return `${from}–${to} of ${totalCount}`;
}
