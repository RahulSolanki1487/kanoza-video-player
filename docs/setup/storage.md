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

Cloud listings page by cursor and return no total, so the playlist shows **Prev / Next**. Numbered pages and an exact count need a backend that returns `totalCount` (an optional index, Phase 4).
