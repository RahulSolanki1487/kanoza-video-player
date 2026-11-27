import { GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { requireEnv } from '../adapter-registry.js';
import type { SignedUrl, StorageAdapter, StoragePage } from '../types.js';
import { joinUrl } from './url-path.js';

export interface S3Options {
  client: S3Client;
  bucket: string;
  /** Base for public links: a CDN, or the path-style endpoint for MinIO/R2. */
  publicBaseUrl: string;
  now?: () => number;
}

/** AWS S3 and S3-compatible stores (MinIO, Cloudflare R2). */
export class S3Adapter implements StorageAdapter {
  private readonly now: () => number;
  constructor(private readonly opts: S3Options) {
    this.now = opts.now ?? Date.now;
  }

  async list(prefix: string, token: string | undefined, max: number): Promise<StoragePage> {
    const res = await this.opts.client.send(new ListObjectsV2Command({
      Bucket: this.opts.bucket, Prefix: prefix, Delimiter: '/', MaxKeys: max, ContinuationToken: token,
    }));
    return {
      entries: (res.Contents ?? []).filter((o) => o.Key && o.Key !== prefix).map((o) => ({ key: o.Key!, size: o.Size })),
      nextToken: res.IsTruncated ? res.NextContinuationToken : undefined,
    };
  }

  async exists(key: string): Promise<boolean> {
    try {
      await this.opts.client.send(new HeadObjectCommand({ Bucket: this.opts.bucket, Key: key }));
      return true;
    } catch (e) {
      const err = e as { name?: string; $metadata?: { httpStatusCode?: number } };
      if (err.name === 'NotFound' || err.name === 'NoSuchKey' || err.$metadata?.httpStatusCode === 404) return false;
      throw e;
    }
  }

  publicUrl(key: string): string {
    return joinUrl(this.opts.publicBaseUrl, key);
  }

  async sign(key: string, ttlSeconds: number): Promise<SignedUrl> {
    const url = await getSignedUrl(this.opts.client, new GetObjectCommand({ Bucket: this.opts.bucket, Key: key }), { expiresIn: ttlSeconds });
    return { url, expiresAt: this.now() + ttlSeconds * 1000 };
  }
}

type Env = Record<string, string | undefined>;

export function createS3Adapter(env: Env): S3Adapter {
  const bucket = requireEnv(env, 'S3_BUCKET');
  const endpoint = env.S3_ENDPOINT;
  const region = env.S3_REGION ?? 'us-east-1';
  const client = new S3Client({
    region,
    endpoint,
    forcePathStyle: env.S3_FORCE_PATH_STYLE === 'true' || Boolean(endpoint),
    ...(env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY
      ? { credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY } }
      : {}),
  });
  const publicBaseUrl = env.PUBLIC_BASE_URL
    ?? (endpoint ? `${endpoint.replace(/\/+$/, '')}/${bucket}` : `https://${bucket}.s3.${region}.amazonaws.com`);
  return new S3Adapter({ client, bucket, publicBaseUrl });
}
