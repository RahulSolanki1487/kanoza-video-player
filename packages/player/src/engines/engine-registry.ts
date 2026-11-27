import type { EngineKind } from '../core/source.js';
import type { PlaybackEngine } from '../types.js';

export type EngineFactory = () => PlaybackEngine;

/** Maps an engine kind to a factory. New engines register here instead of editing the player. */
export class EngineRegistry {
  private readonly factories = new Map<EngineKind, EngineFactory>();

  register(kind: EngineKind, factory: EngineFactory): this {
    this.factories.set(kind, factory);
    return this;
  }

  create(kind: EngineKind): PlaybackEngine {
    const factory = this.factories.get(kind);
    if (!factory) throw new Error(`No engine registered for "${kind}"`);
    return factory();
  }
}
