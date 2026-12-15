// Run once before launch:  node tools/localize-photos.mjs
// Copies every photo and video still loading from the current Busy Boys site into assets/live/,
// then points all pages at the local copies. Needs Node 18+. Safe to run again.
import { readFile, writeFile, mkdir, readdir, access } from 'node:fs/promises';
import { join, dirname, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'assets', 'live');
const RE = /https:\/\/busyboysroofing\.com\/imageserver\/[^"'()\s#]+/g;
const pages = [];
for (const d of ['.', 'option-1', 'option-2', 'option-3', 'option-4'])
  for (const f of await readdir(join(root, d))) if (extname(f) === '.html') pages.push(join(root, d, f));
const text = new Map(); const urls = new Map();
for (const p of pages) { const t = await readFile(p, 'utf8'); text.set(p, t); for (const u of t.match(RE) || []) urls.set(u, ''); }
await mkdir(out, { recursive: true });
let failed = 0;
for (const u of urls.keys()) {
  const name = decodeURIComponent(u.split('/').pop()).toLowerCase().replace(/[^a-z0-9.]+/g, '-'); const file = join(out, name);
  try { await access(file); } catch {
    try { const r = await fetch(u); if (!r.ok) throw new Error(r.status); await writeFile(file, Buffer.from(await r.arrayBuffer())); console.log('saved', name); }
    catch (e) { failed++; console.error('FAILED', u, e.message); continue; }
  }
  urls.set(u, file);
}
for (const [p, t] of text) {
  const n = t.replace(RE, u => urls.get(u) ? relative(dirname(p), urls.get(u)).replaceAll('\\', '/') : u);
  if (n !== t) await writeFile(p, n);
}
console.log(`${urls.size - failed} of ${urls.size} files are now local.`); if (failed) process.exit(1);
