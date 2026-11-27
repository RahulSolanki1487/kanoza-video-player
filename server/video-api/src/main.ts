import { createDefaultAdapters } from './default-adapters.js';
import { createServer } from './compose.js';
import { loadConfig } from './config.js';

const config = loadConfig(process.env);
const app = await createServer(config, process.env, createDefaultAdapters());
await app.listen({ port: config.port, host: config.host });
console.log(`video-api listening on ${config.host}:${config.port} (${config.storageProvider}, ${config.accessMode})`);
