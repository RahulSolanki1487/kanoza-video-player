// Size budget for @kanoza/player. Run after `npm run build`.
//   node scripts/check-size.mjs           check against the budget (exit 1 if over)
//
// "Core" is what a page loads for <kanoza-player> before any stream plays: the element, its
// UI, the playlist and the engine registry, minified and gzipped, with `lit` included.
// hls.js and Shaka are measured separately: they must stay behind `import()`, so a page
// that only plays MP4s never downloads them.
import { build } from 'esbuild';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const entry = join(root, 'dist', 'define.js');
const BUDGET_CORE_GZIP = 30 * 1024; // plan: core without engines under 30 KB gzipped
const LAZY_ENGINES = ['hls.js', 'shaka-player'];

if (!existsSync(entry)) { console.error('dist/define.js not found: run `npm run build` first.'); process.exit(2); }

async function bundle(entryPoints, external = []) {
  const result = await build({
    entryPoints, external, bundle: true, minify: true, format: 'esm', target: 'es2022',
    write: false, metafile: true, logLevel: 'silent', outfile: join(root, 'size-check.js'), absWorkingDir: root,
  });
  const file = result.outputFiles[0].contents;
  return { gzip: gzipSync(file, { level: 9 }).length, raw: file.length, metafile: result.metafile };
}

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const failures = [];

const core = await bundle([entry], LAZY_ENGINES);
const ownCode = await bundle([entry], [...LAZY_ENGINES, 'lit', 'lit/*', '@lit/*']);
console.log(`core (with lit)     ${kb(core.gzip).padStart(9)} gzip  ${kb(core.raw).padStart(9)} min   budget ${kb(BUDGET_CORE_GZIP)}`);
console.log(`core (without lit)  ${kb(ownCode.gzip).padStart(9)} gzip  ${kb(ownCode.raw).padStart(9)} min`);
if (core.gzip > BUDGET_CORE_GZIP) failures.push(`core is ${kb(core.gzip)} gzipped, over the ${kb(BUDGET_CORE_GZIP)} budget`);

// Engines must only be reached through dynamic import().
const imports = Object.values(core.metafile.outputs).flatMap((o) => o.imports);
for (const name of LAZY_ENGINES) {
  const uses = imports.filter((i) => i.path === name);
  const lazy = await bundle([name]);
  console.log(`${name.padEnd(19)} ${kb(lazy.gzip).padStart(9)} gzip  ${kb(lazy.raw).padStart(9)} min   loaded on demand`);
  if (uses.length === 0) failures.push(`${name} is not imported at all: did the engine get removed or inlined?`);
  for (const use of uses) if (use.kind !== 'dynamic-import') failures.push(`${name} is imported with "${use.kind}": it must use import() so it loads only when a stream needs it`);
}

if (failures.length) { console.error(`\nSize check FAILED:\n- ${failures.join('\n- ')}`); process.exit(1); }
console.log(`\nSize check passed: ${kb(BUDGET_CORE_GZIP - core.gzip)} of headroom.`);
