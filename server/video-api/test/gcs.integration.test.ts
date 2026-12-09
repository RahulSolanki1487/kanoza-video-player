import { Storage } from '@google-cloud/storage';
import { AdapterRegistry } from '../src/adapter-registry.js';
import { createGcsAdapter } from '../src/adapters/gcs.js';
import { createServer } from '../src/compose.js';
import { loadConfig } from '../src/config.js';
import { expectNumberedPaging } from './index-scenario.js';

// Needs fake-gcs-server: `docker compose up -d fake-gcs`, then GCS_TEST_ENDPOINT=http://127.0.0.1:4443 npm run test:integration
const endpoint = process.env.GCS_TEST_ENDPOINT;
const env = { STORAGE_PROVIDER: 'gcs', GCS_BUCKET: 'kanoza-test', GCS_API_ENDPOINT: endpoint, GCS_PROJECT_ID: 'test' };

describe.skipIf(!endpoint)('GCS adapter (fake-gcs-server)', () => {
  beforeAll(async () => {
    const storage = new Storage({ apiEndpoint: endpoint, projectId: 'test' });
    const bucket = storage.bucket('kanoza-test');
    if (!(await bucket.exists())[0]) await storage.createBucket('kanoza-test');
    for (let i = 1; i <= 24; i++) await bucket.file(`projects/onboarding/${String(i).padStart(2, '0')}.mp4`).save(`v${i}`, { contentType: 'video/mp4' });
    await bucket.file('projects/onboarding/notes.txt').save('x');
  });

  it('lists 24 videos as 10 + 10 + 4', async () => {
    const app = await createServer(loadConfig(env), env, new AdapterRegistry().register('gcs', createGcsAdapter));
    const sizes: number[] = [];
    let cursor = '';
    for (;;) {
      const body = (await app.inject({ method: 'GET', url: `/api/videos?folder=projects/onboarding&pageSize=10${cursor ? `&cursor=${cursor}` : ''}` })).json();
      sizes.push(body.items.length);
      if (!body.nextCursor) break;
      cursor = body.nextCursor;
    }
    expect(sizes).toEqual([10, 10, 4]);
  });

  it('folder index: numbered pages over real objects, kept current by a storage event', async () => {
    await expectNumberedPaging(env, new AdapterRegistry().register('gcs', createGcsAdapter), 'projects/onboarding', 24);
  });
});
