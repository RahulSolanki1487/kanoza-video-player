import { EngineRegistry } from './engine-registry.js';
import { HlsEngine } from './hls-engine.js';
import { NativeEngine } from './native-engine.js';
import { ShakaEngine } from './shaka-engine.js';

export function createDefaultRegistry(): EngineRegistry {
  return new EngineRegistry()
    .register('native', () => new NativeEngine('native'))
    .register('native-hls', () => new NativeEngine('native-hls'))
    .register('hls', () => new HlsEngine())
    .register('dash', () => new ShakaEngine());
}
