# 0005 — Optional folder index in SQLite for numbered paging

Status: Accepted · 2026-12-08

## Context

Cloud listings page by opaque token and return no total, so the playlist could only offer Prev / Next. Folders with hundreds of videos need an exact count and numbered pages that jump to any page. That requires knowing the files of a folder without listing it from the start every time.

## Decision

- The backend can keep an **index** of each folder's video files and serve pages from it. It is optional: without `INDEX_PATH` nothing changes.
- The index is **SQLite through Node's built-in `node:sqlite`**: no native add-on to install, one file, no server to run. It needs Node 22.13 or newer, which only the video-api package requires.
- Two small interfaces own the boundary: `FolderIndexReader` (a page plus a total) and `FolderIndexWriter` (replace a folder, add or remove one file). SQLite is one implementation.
- **Fill it** by scanning a folder from storage, either on demand (`POST /api/index/rebuild`) or in the background the first time an unscanned folder is requested. Until a folder is scanned it is served by the existing cursor listing, so the first visitor is never blocked and a scan failure never breaks listing.
- **Keep it current** with storage notifications posted to `POST /api/index/events`. One parser per format (S3/MinIO, Azure Event Grid, Google Pub/Sub, a plain shape) is registered in a list, so a new cloud adds a parser and edits nothing else. Events are idempotent. A scheduled rebuild is the safety net for lost events.
- Both endpoints need a shared secret, and are not served without one.

## Alternatives considered

- **Redis:** fits several API instances, but needs a server to run and an extra client library. The interfaces leave room for it as a second implementation.
- **`better-sqlite3`:** faster and works on older Node, but a native add-on whose install scripts fail on locked-down machines and CI images.
- **Counting by listing everything on every request:** simple, but one request costs one storage call per 1000 files and gets slower as folders grow.
- **Offset tokens only (no index):** storage tokens cannot be computed for page N, so jumping to a page is impossible without visiting the ones before it.

## Consequences

- A folder with an index shows exact counts, numbered pages and exact search totals, and a page costs one local query instead of storage calls.
- The index can be stale between an event being lost and the next rebuild. The setup guide says so and recommends a nightly rebuild.
- One API instance owns the SQLite file. Several instances need the Redis (or database) implementation of the two interfaces.
- The video-api package requires Node 22.13 or newer.
