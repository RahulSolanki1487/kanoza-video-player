import type { AdapterRegistry } from './adapter-registry.js';
import { buildApp } from './app.js';
import { FolderLister } from './folder-lister.js';
import type { AppConfig } from './config.js';
import { PublicUrlResolver, SignedUrlResolver } from './url-resolvers.js';
import { VideoService } from './video-service.js';

type Env = Record<string, string | undefined>;

/** Composition root: wires config, the chosen storage adapter and the HTTP app. */
export async function createServer(config: AppConfig, env: Env, adapters: AdapterRegistry) {
  const adapter = await adapters.create(config.storageProvider, env);
  const urls = config.accessMode === 'signed'
    ? new SignedUrlResolver(adapter, config.signedTtlSeconds)
    : new PublicUrlResolver(adapter);
  const service = new VideoService(new FolderLister(adapter), adapter, urls);
  return buildApp(service, config);
}
