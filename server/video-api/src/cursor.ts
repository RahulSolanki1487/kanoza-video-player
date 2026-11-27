/** Where a listing resumes: the storage token of a raw page and how many of its entries are already used. */
export interface CursorState {
  token?: string;
  offset: number;
}

export function encodeCursor(state: CursorState): string {
  return Buffer.from(JSON.stringify({ t: state.token, o: state.offset })).toString('base64url');
}

/** Returns null for anything that isn't a cursor we issued. */
export function decodeCursor(cursor: string): CursorState | null {
  try {
    const raw = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as { t?: unknown; o?: unknown };
    if ((raw.t !== undefined && typeof raw.t !== 'string') || typeof raw.o !== 'number' || raw.o < 0 || !Number.isInteger(raw.o)) return null;
    return { token: raw.t as string | undefined, offset: raw.o };
  } catch {
    return null;
  }
}
