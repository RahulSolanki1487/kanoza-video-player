/**
 * Fills the local dev stack with 24 sample videos so the playlist works without a cloud account.
 * Usage: `npm run seed -w @kanoza/video-api` (after `docker compose up -d`).
 * Set SEED_TARGETS=azure,s3 to choose targets (default: both). SAMPLE_VIDEO_URL overrides the source clip.
 */
import { PutObjectCommand, CreateBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { BlobServiceClient } from '@azure/storage-blob';

const SAMPLE = process.env.SAMPLE_VIDEO_URL ?? 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
const COUNT = Number(process.env.SEED_COUNT ?? 24);
const FOLDER = process.env.SEED_FOLDER ?? 'projects/onboarding';
const targets = (process.env.SEED_TARGETS ?? 'azure,s3').split(',').map((t) => t.trim());

const azureConn = process.env.AZURE_STORAGE_CONNECTION_STRING
  ?? 'DefaultEndpointsProtocol=http;AccountName=devstoreaccount1;AccountKey=Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==;BlobEndpoint=http://127.0.0.1:10000/devstoreaccount1;';

async function main() {
  console.log(`Downloading sample clip: ${SAMPLE}`);
  const res = await fetch(SAMPLE);
  if (!res.ok) throw new Error(`Could not download the sample clip (${res.status})`);
  const clip = Buffer.from(await res.arrayBuffer());
  const names = Array.from({ length: COUNT }, (_, i) => `${FOLDER}/${String(i + 1).padStart(2, '0')}-sample.mp4`);

  if (targets.includes('azure')) {
    const service = BlobServiceClient.fromConnectionString(azureConn);
    const container = service.getContainerClient(process.env.AZURE_STORAGE_CONTAINER ?? 'videos');
    await container.createIfNotExists();
    // Browsers need CORS with Range support to seek.
    await service.setProperties({ cors: [{ allowedOrigins: '*', allowedMethods: 'GET,HEAD,OPTIONS', allowedHeaders: 'range,content-type', exposedHeaders: 'Content-Length,Content-Range,Accept-Ranges', maxAgeInSeconds: 3600 }] });
    for (const name of names) {
      await container.getBlockBlobClient(name).uploadData(clip, { blobHTTPHeaders: { blobContentType: 'video/mp4' } });
    }
    console.log(`Azure (Azurite): uploaded ${names.length} videos to ${container.containerName}/${FOLDER}/`);
  }

  if (targets.includes('s3')) {
    const bucket = process.env.S3_BUCKET ?? 'videos';
    const s3 = new S3Client({
      region: 'us-east-1', endpoint: process.env.S3_ENDPOINT ?? 'http://127.0.0.1:9000', forcePathStyle: true,
      credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID ?? 'minioadmin', secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? 'minioadmin' },
    });
    try { await s3.send(new CreateBucketCommand({ Bucket: bucket })); } catch (e) {
      if (!/BucketAlreadyOwnedByYou|BucketAlreadyExists/.test(String((e as Error).name))) throw e;
    }
    for (const name of names) await s3.send(new PutObjectCommand({ Bucket: bucket, Key: name, Body: clip, ContentType: 'video/mp4' }));
    console.log(`S3 (SeaweedFS): uploaded ${names.length} videos to ${bucket}/${FOLDER}/`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
