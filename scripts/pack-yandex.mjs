// Validates dist/ against Yandex Games upload rules and packs it into release/*.zip.
// Usage: node scripts/pack-yandex.mjs [distDir]
import { readdirSync, readFileSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { zipSync } from 'fflate';

const dist = process.argv[2] ?? 'dist';
const MAX_BYTES = 100 * 1024 * 1024; // archive limit in the Yandex console
const errors = [];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = walk(dist);
const rel = (p) => relative(dist, p).split(sep).join('/');

if (!files.some((f) => rel(f) === 'index.html')) errors.push('index.html must be at the archive root');

for (const f of files) {
  const name = rel(f);
  if (!/^[A-Za-z0-9._\-/]+$/.test(name)) errors.push(`bad file name (only latin letters, digits, . _ - allowed): ${name}`);
}

const html = readFileSync(join(dist, 'index.html'), 'utf8');
// Absolute /assets/... paths break inside the Yandex iframe; everything must be relative.
for (const m of html.matchAll(/(?:src|href)="(\/[^"]*)"/g)) {
  if (m[1] !== '/sdk.js') errors.push(`absolute path in index.html: ${m[1]}`);
}
// External resources are not allowed except the SDK.
for (const m of html.matchAll(/(?:src|href)="(https?:\/\/[^"]*)"/g)) errors.push(`external resource in index.html: ${m[1]}`);

const entries = Object.fromEntries(files.map((f) => [rel(f), readFileSync(f)]));
const zip = zipSync(entries, { level: 9 });
if (zip.byteLength > MAX_BYTES) errors.push(`archive is ${(zip.byteLength / 1e6).toFixed(1)} MB, limit 100 MB`);

if (errors.length) {
  console.error('Yandex build check FAILED:\n  - ' + errors.join('\n  - '));
  process.exit(1);
}

mkdirSync('release', { recursive: true });
const out = 'release/nonogram-albums-yandex.zip';
writeFileSync(out, zip);
console.log(`OK: ${files.length} files, ${(zip.byteLength / 1024).toFixed(1)} KB -> ${out}`);
