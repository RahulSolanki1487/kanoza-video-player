import { DefaultAzureCredential } from '@azure/identity';
import {
  BlobSASPermissions, BlobServiceClient, ContainerClient, StorageSharedKeyCredential,
  generateBlobSASQueryParameters, type BlobItem, type ContainerListBlobHierarchySegmentResponse, type UserDelegationKey,
} from '@azure/storage-blob';
import { requireEnv } from '../adapter-registry.js';
import type { SignedUrl, StorageAdapter, StoragePage } from '../types.js';
import { joinUrl } from './url-path.js';

export interface AzureBlobOptions {
  service: BlobServiceClient;
  container: string;
  /** CDN or custom domain in front of the container. Defaults to the blob URL. */
  publicBaseUrl?: string;
  /** Clock, injected for tests. */
  now?: () => number;
}

const KEY_LIFETIME_MS = 60 * 60 * 1000;
const KEY_REFRESH_MARGIN_MS = 5 * 60 * 1000;

export class AzureBlobAdapter implements StorageAdapter {
  private readonly containerClient: ContainerClient;
  private readonly now: () => number;
  private delegationKey?: { key: UserDelegationKey; expiresAt: number };

  constructor(private readonly opts: AzureBlobOptions) {
    this.containerClient = opts.service.getContainerClient(opts.container);
    this.now = opts.now ?? Date.now;
  }

  async list(prefix: string, token: string | undefined, max: number): Promise<StoragePage> {
    const iterator = this.containerClient
      .listBlobsByHierarchy('/', { prefix })
      .byPage({ maxPageSize: max, continuationToken: token });
    const { value } = (await iterator.next()) as IteratorResult<ContainerListBlobHierarchySegmentResponse & { continuationToken?: string }>;
    if (!value) return { entries: [] };
    return {
      entries: value.segment.blobItems.map((b: BlobItem) => ({ key: b.name, size: b.properties.contentLength })),
      nextToken: value.continuationToken || undefined,
    };
  }

  exists(key: string): Promise<boolean> {
    return this.containerClient.getBlobClient(key).exists();
  }

  publicUrl(key: string): string {
    return this.opts.publicBaseUrl ? joinUrl(this.opts.publicBaseUrl, key) : this.containerClient.getBlobClient(key).url;
  }

  /** Shared-key SAS when the account key is known (connection string, Azurite); otherwise a user-delegation SAS. */
  async sign(key: string, ttlSeconds: number): Promise<SignedUrl> {
    const startsOn = new Date(this.now() - 60_000);
    const expiresOn = new Date(this.now() + ttlSeconds * 1000);
    const blob = this.containerClient.getBlobClient(key);
    const permissions = BlobSASPermissions.parse('r');
    const base = { containerName: this.opts.container, blobName: key, permissions, startsOn, expiresOn };
    const credential = this.opts.service.credential;
    const sas = credential instanceof StorageSharedKeyCredential
      ? generateBlobSASQueryParameters(base, credential)
      : generateBlobSASQueryParameters(base, await this.getDelegationKey(expiresOn), this.opts.service.accountName);
    const url = this.opts.publicBaseUrl ? joinUrl(this.opts.publicBaseUrl, key) : blob.url;
    return { url: `${url}?${sas.toString()}`, expiresAt: expiresOn.getTime() };
  }

  private async getDelegationKey(needUntil: Date): Promise<UserDelegationKey> {
    const cached = this.delegationKey;
    if (cached && cached.expiresAt - KEY_REFRESH_MARGIN_MS > needUntil.getTime()) return cached.key;
    const start = new Date(this.now() - 60_000);
    const expiry = new Date(Math.max(needUntil.getTime(), this.now()) + KEY_LIFETIME_MS);
    const key = await this.opts.service.getUserDelegationKey(start, expiry);
    this.delegationKey = { key, expiresAt: expiry.getTime() };
    return key;
  }
}

type Env = Record<string, string | undefined>;

export function createAzureAdapter(env: Env): AzureBlobAdapter {
  const container = requireEnv(env, 'AZURE_STORAGE_CONTAINER');
  const connection = env.AZURE_STORAGE_CONNECTION_STRING;
  const service = connection
    ? BlobServiceClient.fromConnectionString(connection)
    : new BlobServiceClient(
        env.AZURE_STORAGE_ACCOUNT_URL ?? `https://${requireEnv(env, 'AZURE_STORAGE_ACCOUNT')}.blob.core.windows.net`,
        new DefaultAzureCredential(),
      );
  return new AzureBlobAdapter({ service, container, publicBaseUrl: env.PUBLIC_BASE_URL });
}
