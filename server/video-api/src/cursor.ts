/** Where a listing resumes: the storage token of a raw page and how many of its entries are already used. */
export interface CursorState {
  token?: string;
  offset: number;
}

/** Cursor from a counted listing: just the number of files to skip. Cannot be used without an index. */
export function encodeIndexCursor(offset: number): string {
  return Buffer.from(JSON.stringify({ i: offset })).toString('base64url');
}

/** The offset inside an index cursor, or null for anything else (including storage cursors). */
export function decodeIndexCursor(cursor: string): number | null {
  try {
    const raw = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as { i?: unknown };
    return typeof raw.i === 'number' && Number.isInteger(raw.i) && raw.i >= 0 ? raw.i : null;
  } catch {
    return null;
  }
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
