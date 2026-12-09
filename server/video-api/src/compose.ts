import type { AdapterRegistry } from './adapter-registry.js';
import { buildApp } from './app.js';
import { FolderLister, type FolderListing } from './folder-lister.js';
import { createDefaultParsers } from './folder-index/events.js';
import { IndexedFolderLister } from './folder-index/indexed-folder-lister.js';
import { FolderScanner } from './folder-index/folder-scanner.js';
import { StorageIndexAdmin, type IndexAdmin } from './folder-index/index-admin.js';
import { SqliteFolderIndex } from './folder-index/sqlite-folder-index.js';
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
  let folders: FolderListing = new FolderLister(adapter);
  let admin: IndexAdmin | undefined;
  let index: SqliteFolderIndex | undefined;
  if (config.indexPath) {
    index = new SqliteFolderIndex(config.indexPath);
    const scanner = new FolderScanner(adapter, index, Date.now, (prefix, error) => console.error(`Folder index scan of "${prefix}" failed:`, error));
    folders = new IndexedFolderLister(index, scanner, folders);
    admin = new StorageIndexAdmin(createDefaultParsers(), index, scanner);
  }
  const app = await buildApp(new VideoService(folders, adapter, urls), config, admin);
  if (index) app.addHook('onClose', async () => { index.close(); });
  return app;
}
