import type { StorageAdapter } from './types.js';

type Env = Record<string, string | undefined>;
export type AdapterFactory = (env: Env) => StorageAdapter | Promise<StorageAdapter>;

/** Maps `STORAGE_PROVIDER` to an adapter factory. Adding a cloud means registering a factory. */
export class AdapterRegistry {
  private readonly factories = new Map<string, AdapterFactory>();

  register(name: string, factory: AdapterFactory): this {
    this.factories.set(name, factory);
    return this;
  }

  async create(name: string, env: Env): Promise<StorageAdapter> {
    const factory = this.factories.get(name);
    if (!factory) {
      throw new Error(`Unknown STORAGE_PROVIDER "${name}". Use one of: ${[...this.factories.keys()].join(', ')}`);
    }
    return factory(env);
  }
}

export function requireEnv(env: Env, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}
