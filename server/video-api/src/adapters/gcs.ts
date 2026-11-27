import { Storage } from '@google-cloud/storage';
import { requireEnv } from '../adapter-registry.js';
import type { SignedUrl, StorageAdapter, StoragePage } from '../types.js';
import { joinUrl } from './url-path.js';

export interface GcsOptions {
  storage: Storage;
  bucket: string;
  publicBaseUrl: string;
  now?: () => number;
}

export class GcsAdapter implements StorageAdapter {
  private readonly now: () => number;
  constructor(private readonly opts: GcsOptions) {
    this.now = opts.now ?? Date.now;
  }

  async list(prefix: string, token: string | undefined, max: number): Promise<StoragePage> {
    const [files, next] = await this.opts.storage.bucket(this.opts.bucket).getFiles({
      prefix, delimiter: '/', maxResults: max, pageToken: token, autoPaginate: false,
    });
    return {
      entries: files.filter((f) => f.name !== prefix).map((f) => ({ key: f.name, size: Number(f.metadata.size) || undefined })),
      nextToken: (next as { pageToken?: string } | null)?.pageToken,
    };
  }

  async exists(key: string): Promise<boolean> {
    const [exists] = await this.opts.storage.bucket(this.opts.bucket).file(key).exists();
    return exists;
  }

  publicUrl(key: string): string {
    return joinUrl(this.opts.publicBaseUrl, key);
  }

  async sign(key: string, ttlSeconds: number): Promise<SignedUrl> {
    const expiresAt = this.now() + ttlSeconds * 1000;
    const [url] = await this.opts.storage.bucket(this.opts.bucket).file(key).getSignedUrl({ version: 'v4', action: 'read', expires: expiresAt });
    return { url, expiresAt };
  }
}

type Env = Record<string, string | undefined>;

export function createGcsAdapter(env: Env): GcsAdapter {
  const bucket = requireEnv(env, 'GCS_BUCKET');
  const endpoint = env.GCS_API_ENDPOINT;
  const storage = new Storage({ projectId: env.GCS_PROJECT_ID, ...(endpoint ? { apiEndpoint: endpoint } : {}) });
  const publicBaseUrl = env.PUBLIC_BASE_URL ?? `${endpoint ?? 'https://storage.googleapis.com'}/${bucket}`;
  return new GcsAdapter({ storage, bucket, publicBaseUrl });
}
