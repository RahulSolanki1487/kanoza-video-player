import type { AccessMode } from './types.js';

export interface AppConfig {
  port: number;
  host: string;
  accessMode: AccessMode;
  /** Lifetime of signed links in seconds. */
  signedTtlSeconds: number;
  /** Only folders under this prefix may be listed. Empty means the whole bucket. */
  rootPrefix: string;
  maxPageSize: number;
  corsOrigins: string[] | true;
  storageProvider: string;
  /** SQLite file for the folder index (`:memory:` for a throwaway one). Empty turns the index off. */
  indexPath: string;
  /** Secret for the index endpoints (storage events, rebuild). Empty leaves those endpoints off. */
  indexToken: string;
}

type Env = Record<string, string | undefined>;

function positiveInt(value: string | undefined, fallback: number, name: string): number {
  if (value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${name} must be a positive integer`);
  return n;
}

export function loadConfig(env: Env): AppConfig {
  const accessMode = (env.ACCESS_MODE ?? 'public') as AccessMode;
  if (accessMode !== 'public' && accessMode !== 'signed') throw new Error('ACCESS_MODE must be "public" or "signed"');
  const origins = env.CORS_ORIGINS?.trim();
  return {
    port: positiveInt(env.PORT, 3000, 'PORT'),
    host: env.HOST ?? '0.0.0.0',
    accessMode,
    signedTtlSeconds: positiveInt(env.SIGNED_URL_TTL_SECONDS, 3600, 'SIGNED_URL_TTL_SECONDS'),
    rootPrefix: normalizePrefix(env.ROOT_PREFIX ?? ''),
    maxPageSize: positiveInt(env.MAX_PAGE_SIZE, 50, 'MAX_PAGE_SIZE'),
    corsOrigins: !origins || origins === '*' ? true : origins.split(',').map((o) => o.trim()).filter(Boolean),
    storageProvider: (env.STORAGE_PROVIDER ?? '').toLowerCase(),
    indexPath: env.INDEX_PATH ?? '',
    indexToken: env.INDEX_EVENTS_TOKEN ?? '',
  };
}

/** `a/b` → `a/b/`; empty stays empty; leading slashes dropped. */
export function normalizePrefix(prefix: string): string {
  const trimmed = prefix.replace(/^\/+/, '');
  return trimmed === '' || trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
}
