/** A change to a file in storage, in one shape whatever cloud reported it. */
export interface IndexEvent {
  type: 'created' | 'removed';
  key: string;
  size?: number;
}

/**
 * Reads one cloud's notification format. `parse` returns `null` when the body is not in this format,
 * so the next parser can try. Adding a cloud means writing a parser and registering it.
 */
export interface EventParser {
  readonly name: string;
  parse(body: unknown): IndexEvent[] | null;
  /** Some clouds check the endpoint first (Azure Event Grid): the JSON to send back, or `null`. */
  handshake?(body: unknown): unknown | null;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The simple shape for anything else (a Lambda, a script): `{ "events": [{ "type": "created", "key": "a/b.mp4" }] }`. */
export const normalizedParser: EventParser = {
  name: 'normalized',
  parse(body) {
    if (!isRecord(body) || !Array.isArray(body.events)) return null;
    const out: IndexEvent[] = [];
    for (const e of body.events) {
      if (!isRecord(e) || (e.type !== 'created' && e.type !== 'removed') || typeof e.key !== 'string' || !e.key) return null;
      out.push({ type: e.type, key: e.key, ...(typeof e.size === 'number' ? { size: e.size } : {}) });
    }
    return out;
  },
};

/**
 * S3 event notification JSON, as MinIO and SeaweedFS post it to a webhook. On AWS, forward the
 * notification here with EventBridge (API destination) or a small Lambda.
 */
export const s3Parser: EventParser = {
  name: 's3',
  parse(body) {
    if (!isRecord(body) || !Array.isArray(body.Records)) return null;
    const out: IndexEvent[] = [];
    for (const r of body.Records) {
      if (!isRecord(r) || typeof r.eventName !== 'string' || !isRecord(r.s3) || !isRecord(r.s3.object) || typeof r.s3.object.key !== 'string') return null;
      // AWS names events `ObjectCreated:Put`; MinIO and others keep the configuration prefix: `s3:ObjectCreated:Put`.
      const name = r.eventName.replace(/^s3:/, '');
      const type = name.startsWith('ObjectCreated') ? 'created' : name.startsWith('ObjectRemoved') ? 'removed' : null;
      if (!type) continue; // e.g. ObjectRestore, Replication: nothing to do for a listing
      const size = r.s3.object.size;
      out.push({ type, key: decodeS3Key(r.s3.object.key), ...(typeof size === 'number' ? { size } : {}) });
    }
    return out;
  },
};

/** S3 sends keys URL-encoded with `+` for a space. */
function decodeS3Key(key: string): string {
  try { return decodeURIComponent(key.replace(/\+/g, ' ')); } catch { return key; }
}

/** Azure Event Grid delivery: `BlobCreated` and `BlobDeleted`, plus the subscription validation handshake. */
export const azureEventGridParser: EventParser = {
  name: 'azure-event-grid',
  handshake(body) {
    if (!Array.isArray(body)) return null;
    for (const e of body) {
      if (isRecord(e) && e.eventType === 'Microsoft.EventGrid.SubscriptionValidationEvent' && isRecord(e.data) && typeof e.data.validationCode === 'string') {
        return { validationResponse: e.data.validationCode };
      }
    }
    return null;
  },
  parse(body) {
    if (!Array.isArray(body) || body.length === 0 || !body.every((e) => isRecord(e) && typeof e.eventType === 'string' && typeof e.subject === 'string')) return null;
    const out: IndexEvent[] = [];
    for (const e of body as { eventType: string; subject: string; data?: unknown }[]) {
      const type = e.eventType === 'Microsoft.Storage.BlobCreated' ? 'created' : e.eventType === 'Microsoft.Storage.BlobDeleted' ? 'removed' : null;
      const at = e.subject.indexOf('/blobs/');
      if (!type || at < 0) continue;
      const size = isRecord(e.data) ? e.data.contentLength : undefined;
      out.push({ type, key: e.subject.slice(at + '/blobs/'.length), ...(typeof size === 'number' ? { size } : {}) });
    }
    return out;
  },
};

/** Google Cloud Storage notifications delivered by a Pub/Sub push subscription. */
export const gcsPubSubParser: EventParser = {
  name: 'gcs-pubsub',
  parse(body) {
    if (!isRecord(body) || !isRecord(body.message) || !isRecord(body.message.attributes)) return null;
    const { eventType, objectId } = body.message.attributes;
    if (typeof eventType !== 'string' || typeof objectId !== 'string') return null;
    if (eventType === 'OBJECT_FINALIZE') return [{ type: 'created', key: objectId }];
    if (eventType === 'OBJECT_DELETE') return [{ type: 'removed', key: objectId }];
    return []; // OBJECT_METADATA_UPDATE, OBJECT_ARCHIVE: not a change to the listing
  },
};

/** Tries each parser in turn. */
export class EventParsers {
  private readonly parsers: EventParser[] = [];

  register(parser: EventParser): this {
    this.parsers.push(parser);
    return this;
  }

  /** The handshake reply if the body is a validation request from a cloud, else `null`. */
  handshake(body: unknown): unknown | null {
    for (const p of this.parsers) {
      const reply = p.handshake?.(body);
      if (reply) return reply;
    }
    return null;
  }

  /** Events from the first parser that recognises the body, or `null` when none does. */
  parse(body: unknown): IndexEvent[] | null {
    for (const p of this.parsers) {
      const events = p.parse(body);
      if (events) return events;
    }
    return null;
  }
}

export function createDefaultParsers(): EventParsers {
  return new EventParsers().register(normalizedParser).register(s3Parser).register(azureEventGridParser).register(gcsPubSubParser);
}
