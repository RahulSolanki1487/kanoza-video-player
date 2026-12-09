# Architecture decision records

Each file records one decision: the context, what was decided, and what else was considered. To change a decision, add a new record that supersedes the old one; don't rewrite history.

| # | Decision | Status | Date |
| --- | --- | --- | --- |
| [0001](0001-web-component-core-with-wrappers.md) | One Lit web component core with thin framework wrappers | Accepted | 2026-11-27 |
| [0002](0002-hls-js-and-shaka-as-engines.md) | hls.js and Shaka Player as engines behind one interface | Accepted | 2026-11-27 |
| [0003](0003-light-dom-bootstrap-and-theme-tokens.md) | Light DOM, stock Bootstrap 5.3, `--kanoza-*` theme tokens | Accepted | 2026-11-27 |
| [0004](0004-rtmp-deferred-to-v2.md) | RTMP deferred to v2; live HLS/DASH from any source in v1 | Accepted | 2026-11-27 |
| [0005](0005-folder-index-sqlite.md) | Optional folder index in SQLite for numbered paging | Accepted | 2026-12-08 |

Template: copy the newest record, bump the number, keep the same headings (Context, Decision, Alternatives considered, Consequences).
