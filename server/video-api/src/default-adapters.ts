import { AdapterRegistry } from './adapter-registry.js';
import { createAzureAdapter } from './adapters/azure-blob.js';
import { createGcsAdapter } from './adapters/gcs.js';
import { createS3Adapter } from './adapters/s3.js';

export function createDefaultAdapters(): AdapterRegistry {
  return new AdapterRegistry()
    .register('azure', createAzureAdapter)
    .register('s3', createS3Adapter)
    .register('gcs', createGcsAdapter);
}
