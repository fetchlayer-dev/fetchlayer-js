#!/usr/bin/env node
// Live contract check: calls real endpoints with the spec's own request example and
// compares every response field against the OpenAPI response schema.
//
//   FETCHLAYER_API_KEY=ss-… npm run test:live                 # one endpoint per platform (~41 billed calls)
//   FETCHLAYER_API_KEY=ss-… node test/live.mjs twitter/search reddit/post
//
// Every call is billed. Responses are never written to disk unless LIVE_DUMP_DIR is set.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { FetchLayer } from '../dist/esm/index.js';

const specsDir = new URL('../specs/', import.meta.url);
const specs = Object.fromEntries(
  readdirSync(specsDir)
    .filter((f) => f.endsWith('.json') && !f.startsWith('_'))
    .map((f) => [f.slice(0, -5), JSON.parse(readFileSync(new URL(f, specsDir), 'utf8'))]),
);

// One representative, inexpensive endpoint per platform (defaults to the first POST route).
const PICK = {
  reddit: '/search', twitter: '/user-tweets', youtube: '/search', 'google-maps': '/place-search',
  chatgpt: '/ask', 'email-finder': '/resolve-target', 'web-unblocker': '/fetch', amazon: '/search-products',
  ebay: '/search-listings', instagram: '/user-profile', tiktok: '/user-profile', douyin: '/user-profile',
};

const resolve = (spec, s) => (s && s.$ref ? spec.components.schemas[s.$ref.split('/').pop()] : s);
const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);

function check(spec, schema, value, path, out) {
  schema = resolve(spec, schema);
  if (!schema || Object.keys(schema).length === 0) return;
  if (schema.oneOf || schema.anyOf) return; // not used by the specs today
  let types = schema.type ? (Array.isArray(schema.type) ? schema.type : [schema.type]) : schema.properties ? ['object'] : [];
  if (types.length === 0) return;
  const t = typeOf(value);
  const ok = types.includes(t) || (t === 'integer' && types.includes('number'));
  if (!ok) {
    out.mismatch.push(`${path}: declared ${types.join('|')}, got ${t}`);
    return;
  }
  if (t === 'object') {
    const props = schema.properties ?? {};
    for (const [k, v] of Object.entries(value)) {
      if (k in props) check(spec, props[k], v, `${path}.${k}`, out);
      else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') check(spec, schema.additionalProperties, v, `${path}.${k}`, out);
      else if (Object.keys(props).length) out.undeclared.push(`${path}.${k} (${typeOf(v)})`);
    }
    for (const r of schema.required ?? []) if (!(r in value)) out.missingRequired.push(`${path}.${r}`);
  } else if (t === 'array' && schema.items) {
    value.slice(0, 5).forEach((v) => check(spec, schema.items, v, `${path}[]`, out));
  }
}

function example(spec, op) {
  const c = op.requestBody?.content?.['application/json'] ?? {};
  const schema = resolve(spec, c.schema) ?? {};
  const ex = c.example ?? Object.values(c.examples ?? {})[0]?.value ?? schema.example;
  return ex ?? {};
}

const camel = (s) => s.replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')).replace(/^[A-Z]/, (c) => c.toLowerCase());

const targets = process.argv.slice(2).length
  ? process.argv.slice(2).map((a) => {
      const [p, ...rest] = a.split('/');
      return [p, '/' + rest.join('/')];
    })
  : Object.keys(specs).map((p) => [p, PICK[p] ?? Object.keys(specs[p].paths).find((k) => specs[p].paths[k].post)]);

const fl = new FetchLayer({ maxRetries: 2, timeoutMs: 120_000 });
const dump = process.env.LIVE_DUMP_DIR;
if (dump) mkdirSync(dump, { recursive: true });
const summary = [];
for (const [platform, path] of targets) {
  const spec = specs[platform];
  const op = spec?.paths[path]?.post;
  if (!op) {
    console.log(`SKIP ${platform}${path}: no such POST route`);
    continue;
  }
  const params = example(spec, op);
  const started = Date.now();
  const row = { endpoint: `${platform}${path}`, params };
  try {
    const res = await fl[camel(platform)][camel(path.slice(1))](params);
    const out = { mismatch: [], undeclared: [], missingRequired: [] };
    check(spec, op.responses['200'].content['application/json'].schema, res, '$', out);
    for (const k of Object.keys(out)) out[k] = [...new Set(out[k])];
    Object.assign(row, { ok: true, ms: Date.now() - started, ...out });
    if (dump) writeFileSync(`${dump}/${platform}${path.replaceAll('/', '_')}.json`, JSON.stringify(res, null, 2));
  } catch (e) {
    Object.assign(row, { ok: false, ms: Date.now() - started, error: `${e.name}: ${e.message}`, code: e.code, retryAfterMs: e.retryAfterMs });
  }
  const flag = !row.ok ? 'ERR ' : row.mismatch.length || row.missingRequired.length ? 'DIFF' : row.undeclared.length ? 'EXTRA' : 'OK  ';
  console.log(`${flag} ${row.endpoint} ${row.ms}ms ${row.ok ? `mismatch=${row.mismatch.length} undeclared=${row.undeclared.length} missingRequired=${row.missingRequired.length}` : row.error}`);
  summary.push(row);
}
if (process.env.LIVE_REPORT) writeFileSync(process.env.LIVE_REPORT, JSON.stringify(summary, null, 2));
process.exitCode = summary.some((r) => !r.ok || r.mismatch?.length || r.missingRequired?.length) ? 1 : 0;
