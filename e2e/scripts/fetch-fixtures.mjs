// Downloads the CC0 sample clip the tests play. WebM (VP8/VP9) is used because the
// open-source builds of Chromium and Firefox that Playwright ships have no H.264.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'harness', 'public', 'flower.webm');
if (existsSync(out)) process.exit(0);
const url = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.webm';
const res = await fetch(url);
if (!res.ok) throw new Error(`Could not download ${url}: HTTP ${res.status}`);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, Buffer.from(await res.arrayBuffer()));
console.log(`Saved ${out}`);
