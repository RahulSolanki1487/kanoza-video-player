# Storage and backend setup

Kanoza's folder playlist needs the reference backend, `server/video-api`. The browser never talks to storage APIs; it calls `GET /api/videos` and plays the URLs that come back.

## 1. Run the backend

```
cp server/video-api/.env.example server/video-api/.env   # edit, then export the variables
npm run build -w @kanoza/video-api && npm run start -w @kanoza/video-api
```

All configuration is through environment variables (see [`.env.example`](../../server/video-api/.env.example)). The same build runs against Azure, S3 or GCS; only `STORAGE_PROVIDER` and that cloud's variables change.

| Variable | Meaning |
| --- | --- |
| `STORAGE_PROVIDER` | `azure`, `s3` or `gcs` |
| `ACCESS_MODE` | `public` (plain URLs, default) or `signed` (short-lived links) |
| `SIGNED_URL_TTL_SECONDS` | Link lifetime in signed mode, default 3600 |
| `ROOT_PREFIX` | Confines listing to a prefix; requests outside it get a 400 |
| `PUBLIC_BASE_URL` | CDN or custom domain in front of the bucket |
| `CORS_ORIGINS` | Allowed site origins for the API (default `*`) |

Point the player at it: `<kanoza-player folder="projects/onboarding/" provider-url="https://api.example.com/api/videos">`.

## 2. Try it locally without a cloud account

```
docker compose up -d                      # SeaweedFS (S3), Azurite, fake-gcs-server
npm run seed -w @kanoza/video-api         # 24 sample videos in Azurite and SeaweedFS (S3)
```

Then run the backend with the Azurite or S3 variables from `.env.example` and `npm run dev` for the React demo (`?mode=folder`).

## 3. Cloud-specific notes

**Azure Blob.** Locally a connection string works. In production use `AZURE_STORAGE_ACCOUNT` with a managed identity (`DefaultAzureCredential`); signed mode then issues **user-delegation SAS** links, which need the *Storage Blob Delegator* role plus read access on the container. The key is cached and renewed. With a connection string (account key) the backend signs with the key instead.

**AWS S3, SeaweedFS, Cloudflare R2.** Set `S3_BUCKET`, `S3_REGION`, and `S3_ENDPOINT` for non-AWS stores. Credentials come from the usual AWS chain, or `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY`. Signed mode issues presigned GET URLs.

**Google Cloud Storage.** Set `GCS_BUCKET` and use Application Default Credentials. Signed mode issues V4 signed URLs, which need a service account that can sign.

## 4. Bucket checklist (this is what makes seeking and playback work)

- **CORS** on the bucket or container: allow `GET, HEAD` and the `Range` header from your site's origin, and expose `Content-Length, Content-Range, Accept-Ranges`. Without `Range`, seeking fails; without CORS the player cannot read the file at all.
- **Content type:** upload MP4s as `video/mp4`, WebM as `video/webm`, `.m3u8` as `application/vnd.apple.mpegurl`.
- **`+faststart`:** make MP4s start playing before they finish downloading: `ffmpeg -i in.mp4 -c copy -movflags +faststart out.mp4`.
- **A CDN** in front of the bucket for real traffic; set `PUBLIC_BASE_URL` to it.
- **Posters:** put `intro.jpg` next to `intro.mp4` and the playlist shows it as the thumbnail.
- **HLS renditions:** if `intro/master.m3u8` exists next to `intro.mp4`, the backend returns it instead, so that video gets adaptive quality.

## 5. Signed links

In `signed` mode every item carries `expiresAt`. About 60 seconds before it, the player asks the backend for a fresh link (`GET /api/videos/item?id=`), shows "Refreshing access…" and resumes at the same time.

A signed `.m3u8` does not sign the segments it references. For private HLS use CDN signed cookies or tokens on a path prefix, or add a token to every request with the player's `requestHeaders` (and `with-credentials` for cookies):

```js
player.requestHeaders = (url) => ({ Authorization: `Bearer ${getToken()}` });
```

## 6. Paging

Cloud listings page by cursor and return no total, so by default the playlist shows **Prev / Next**. For a folder with hundreds or thousands of videos you can turn on the **folder index**: the backend keeps a list of each folder's video files in SQLite, returns `totalCount`, and the player shows numbered pages (1, 2, … 10) that jump straight to any page, with exact counts and search totals.

### Turn on the folder index

1. Set `INDEX_PATH` to a file (for example `./data/index.db`; `:memory:` gives a throwaway index). This needs **Node 22.13 or newer**, because the index uses Node's built-in `node:sqlite`.
2. Set `INDEX_EVENTS_TOKEN` to a long random secret. It protects the two index endpoints below; without it they are not served.
3. Build the index for a folder once:

   ```sh
   curl -X POST -H "Authorization: Bearer $INDEX_EVENTS_TOKEN" "http://localhost:3000/api/index/rebuild?folder=projects/onboarding/"
   # {"folder":"projects/onboarding/","files":2431}
   ```

   You can skip this step: the first time someone opens a folder that has no index, the backend answers with the cursor listing (Prev / Next) and scans the folder in the background. The next request is served from the index. If the scan fails (for example storage is down) it is logged and retried at most once a minute, and listing keeps working.

### Keep it up to date

Without events the index goes stale when files are added or deleted. Point your cloud's storage notifications at `POST /api/index/events`; each event adds or removes one file, and replaying an event does no harm.

| Cloud | How to send events | Body the endpoint reads |
| --- | --- | --- |
| Azure Blob | Event Grid subscription for `BlobCreated` and `BlobDeleted`, webhook endpoint `https://<host>/api/index/events?token=<secret>` (Event Grid cannot set headers, so the secret goes in the URL). The validation handshake is answered automatically. | Event Grid events |
| Google Cloud Storage | Bucket notification to a Pub/Sub topic (`OBJECT_FINALIZE`, `OBJECT_DELETE`) with a push subscription to the endpoint. | Pub/Sub push message |
| MinIO and other S3-compatible stores | Bucket webhook notification for `s3:ObjectCreated:*` and `s3:ObjectRemoved:*`. | S3 event JSON |
| AWS S3 | S3 cannot call a web address itself: send the event to EventBridge (an API destination) or a small Lambda that posts it here. | S3 event JSON, or the simple shape below |
| Anything else | Post `{ "events": [{ "type": "created" \| "removed", "key": "projects/a.mp4", "size": 123 }] }`. | The simple shape |

Send the secret as `Authorization: Bearer <secret>`, or as `?token=<secret>` when the sender cannot set headers (the URL can end up in logs, so use a secret meant only for this). Only video files are indexed: events for posters, manifests and segments are ignored.

Events can be lost (a failed delivery, a restore from backup). As a safety net, run the rebuild call from a scheduled job, for example nightly. A rebuild replaces the folder's index in one transaction, so readers never see a half-built list.

### Good to know

- **One process owns the index file.** Run a single API instance against it. For several instances behind a load balancer, implement `FolderIndexReader` and `FolderIndexWriter` (`server/video-api/src/folder-index/folder-index.ts`) on Redis or a database server and register it in `compose.ts`; nothing else changes.
- **Order is by key**, the same order storage lists in, so a page never repeats or skips a file.
- **Storage cursors and index cursors differ.** With an index, `page` decides where the page starts. A cursor from before the index existed is ignored; a cursor issued by the index is only valid while the index exists.
- The index stores file names and sizes only: no URLs. Signed links are still created fresh for every page.
