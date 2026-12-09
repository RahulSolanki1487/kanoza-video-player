import cors from '@fastify/cors';
import Fastify, { type FastifyInstance } from 'fastify';
import type { AppConfig } from './config.js';
import { normalizePrefix } from './config.js';
import { InvalidCursorError } from './folder-lister.js';
import { timingSafeEqual } from 'node:crypto';
import type { IndexAdmin } from './folder-index/index-admin.js';
import type { VideoService } from './video-service.js';

/** Rejects `..`, backslashes and anything outside the configured root. Returns the safe prefix or null. */
export function resolveFolder(raw: string | undefined, rootPrefix: string): string | null {
  const folder = normalizePrefix(raw ?? '');
  if (folder.includes('\\') || folder.split('/').includes('..') || folder.includes('\0')) return null;
  const full = folder.startsWith(rootPrefix) ? folder : normalizePrefix(rootPrefix + folder);
  return full.startsWith(rootPrefix) ? full : null;
}

interface ListQuery { folder?: string; page?: string; pageSize?: string; cursor?: string; q?: string }

/** HTTP layer only: parse and validate input, call the service, return its result. */
/** True when `given` equals `expected`, without leaking where they first differ. */
function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The secret from `Authorization: Bearer ...`, or `?token=` for senders that cannot set headers (Event Grid). */
function presentedToken(headers: { authorization?: string }, query: { token?: string }): string {
  const bearer = /^Bearer (.+)$/.exec(headers.authorization ?? '');
  return bearer?.[1] ?? query.token ?? '';
}

export async function buildApp(service: VideoService, config: AppConfig, indexAdmin?: IndexAdmin): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });
  await app.register(cors, { origin: config.corsOrigins });

  app.get('/health', async () => ({ ok: true }));

  app.get<{ Querystring: ListQuery }>('/api/videos', async (req, reply) => {
    const folder = resolveFolder(req.query.folder, config.rootPrefix);
    if (folder === null) return reply.code(400).send({ error: 'Invalid folder' });
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.pageSize ?? 10);
    if (!Number.isInteger(page) || page < 1) return reply.code(400).send({ error: 'page must be a positive integer' });
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > config.maxPageSize) {
      return reply.code(400).send({ error: `pageSize must be between 1 and ${config.maxPageSize}` });
    }
    try {
      return await service.list({ folder, page, pageSize, cursor: req.query.cursor || undefined, q: req.query.q || undefined });
    } catch (e) {
      if (e instanceof InvalidCursorError) return reply.code(400).send({ error: 'Invalid cursor' });
      throw e;
    }
  });

  if (indexAdmin && config.indexToken) registerIndexRoutes(app, indexAdmin, config);

  /** Fresh URL for one item, so the player can renew an expiring signed link. */
  app.get<{ Querystring: { id?: string } }>('/api/videos/item', async (req, reply) => {
    const id = req.query.id ?? '';
    const folder = resolveFolder(id.slice(0, id.lastIndexOf('/') + 1), config.rootPrefix);
    if (!id || folder === null || !id.startsWith(folder)) return reply.code(400).send({ error: 'Invalid id' });
    return service.toItem(id);
  });

  return app;
}

/** Endpoints that keep the folder index up to date. Only registered when INDEX_EVENTS_TOKEN is set. */
function registerIndexRoutes(app: FastifyInstance, admin: IndexAdmin, config: AppConfig): void {
  app.addHook('onRequest', async (req, reply) => {
    if (!req.url.startsWith('/api/index/')) return;
    const query = req.query as { token?: string };
    if (!sameSecret(presentedToken(req.headers, query), config.indexToken)) return reply.code(401).send({ error: 'Unauthorized' });
  });

  /** Storage notifications (S3/MinIO, Azure Event Grid, Google Pub/Sub push, or the plain `{ events }` shape). */
  app.post('/api/index/events', async (req, reply) => {
    const outcome = await admin.handleEvent(req.body);
    if (outcome.kind === 'handshake') return outcome.reply;
    if (outcome.kind === 'unrecognised') return reply.code(400).send({ error: 'Unrecognised event payload' });
    return { applied: outcome.applied, ignored: outcome.ignored };
  });

  /** Rescans one folder from storage: run it once to build the index, or on a schedule as a safety net. */
  app.post<{ Querystring: { folder?: string } }>('/api/index/rebuild', async (req, reply) => {
    const folder = resolveFolder(req.query.folder, config.rootPrefix);
    if (folder === null) return reply.code(400).send({ error: 'Invalid folder' });
    return { folder, files: await admin.rebuild(folder) };
  });
}
