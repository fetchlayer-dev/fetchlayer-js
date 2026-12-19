#!/usr/bin/env node
// Downloads the live platform list (RFC 9727 API catalog) and every platform's
// OpenAPI spec into specs/. Run `npm run specs` then `npm run generate`.
import { mkdir, writeFile, readdir, unlink } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const specsDir = join(root, 'specs');
const SITE = process.env.FETCHLAYER_SITE ?? 'https://fetchlayer.dev';

async function getJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': '@fetchlayer/sdk codegen' } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

const catalog = await getJson(`${SITE}/.well-known/api-catalog`);
const platforms = [];
for (const link of catalog.linkset) {
  const m = /^https:\/\/api\.fetchlayer\.dev\/([^/]+)\/$/.exec(link.anchor);
  if (!m) continue;
  platforms.push({
    id: m[1],
    spec: link['service-desc']?.[0]?.href,
    docs: link['service-doc']?.[0]?.href,
  });
}
if (platforms.length === 0) throw new Error('No platforms found in the API catalog');

await mkdir(specsDir, { recursive: true });
for (const f of await readdir(specsDir)) if (f.endsWith('.json')) await unlink(join(specsDir, f));

for (const p of platforms) {
  const spec = await getJson(p.spec);
  await writeFile(join(specsDir, `${p.id}.json`), JSON.stringify(spec, null, 2) + '\n');
  process.stdout.write(`${p.id} `);
}
await writeFile(
  join(specsDir, '_platforms.json'),
  JSON.stringify(platforms.map(({ id, docs }) => ({ id, docs })), null, 2) + '\n',
);
console.log(`\n${platforms.length} platform specs saved to specs/`);
