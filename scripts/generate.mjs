#!/usr/bin/env node
// Generates typed params/responses, the endpoint table and AI tool definitions
// from the OpenAPI specs in specs/. Deterministic: same specs in, same files out.
//
//   npm run specs      # refresh specs/ from fetchlayer.dev
//   npm run generate   # rewrite src/generated/*
import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const specsDir = join(root, 'specs');
const outDir = join(root, 'src', 'generated');

// Human names for the README and docs. Anything missing falls back to the spec title.
const DISPLAY = {
  reddit: 'Reddit', twitter: 'X (Twitter)', appstore: 'App Store', youtube: 'YouTube',
  'google-maps': 'Google Maps', playstore: 'Google Play Store', 'facebook-ad-library': 'Facebook Ad Library',
  'google-ad-library': 'Google Ads Transparency', 'tiktok-ad-library': 'TikTok Ad Library',
  'linkedin-ad-library': 'LinkedIn Ad Library', trustpilot: 'Trustpilot', goodreads: 'Goodreads',
  glassdoor: 'Glassdoor', tripadvisor: 'Tripadvisor', producthunt: 'Product Hunt', printables: 'Printables',
  makerworld: 'MakerWorld', 'shopify-stores': 'Shopify stores', 'woocommerce-stores': 'WooCommerce stores',
  amazon: 'Amazon', ebay: 'eBay', aliexpress: 'AliExpress', temu: 'Temu', duckduckgo: 'DuckDuckGo',
  'google-search': 'Google Search', bing: 'Bing', chatgpt: 'ChatGPT (AI visibility)', tiktok: 'TikTok',
  instagram: 'Instagram', weibo: 'Weibo', threads: 'Threads', bluesky: 'Bluesky',
  'facebook-marketplace': 'Facebook Marketplace', douyin: 'Douyin', 'link-in-bio': 'Link in bio',
  'web-unblocker': 'Web Unblocker', upwork: 'Upwork', 'email-finder': 'Email Finder', airbnb: 'Airbnb',
  booking: 'Booking.com', flights: 'Flights',
};

// Top-level response arrays that are side-channel info, never the page's items.
const NON_ITEM_ARRAYS = new Set(['notes', 'skippedAds', 'skippedRecords', 'matchedAdvertisers', 'warnings', 'errors', 'missing']);

const camel = (s) => s.replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')).replace(/^[A-Z]/, (c) => c.toLowerCase());
const pascal = (s) => camel(s).replace(/^[a-z]/, (c) => c.toUpperCase());
const snake = (s) => s.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').toLowerCase();
const isIdent = (k) => /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k);
const key = (k) => (isIdent(k) ? k : JSON.stringify(k));

function doc(text, indent, max) {
  if (!text) return '';
  let t = String(text).replace(/\*\//g, '*\\/').trim();
  if (max && t.length > max) t = t.slice(0, max).replace(/\s+\S*$/, '') + ' …';
  const lines = t.split('\n');
  if (lines.length === 1) return `${indent}/** ${lines[0]} */\n`;
  return `${indent}/**\n${lines.map((l) => `${indent} * ${l}`.trimEnd()).join('\n')}\n${indent} */\n`;
}

/** True when a `format` param is the MCP-only json|markdown switch (REST always answers JSON). */
function isMcpFormat(name, schema) {
  return name === 'format' && /^json or markdown/i.test(schema?.description ?? '');
}

class Emitter {
  constructor(spec, prefix, { responseDocMax }) {
    this.spec = spec;
    this.prefix = prefix;
    this.responseDocMax = responseDocMax;
  }

  resolve(s) {
    if (s && s.$ref) return this.spec.components.schemas[s.$ref.split('/').pop()];
    return s;
  }

  type(s, indent, ctx) {
    if (!s || typeof s !== 'object') return 'unknown';
    if (s.$ref) return this.prefix + pascal(s.$ref.split('/').pop());
    if (s.enum) return s.enum.map((v) => JSON.stringify(v)).join(' | ');
    if (s.const !== undefined) return JSON.stringify(s.const);
    if (s.oneOf || s.anyOf) return [...new Set((s.oneOf ?? s.anyOf).map((x) => this.type(x, indent, ctx)))].join(' | ');
    if (s.allOf) return s.allOf.map((x) => `(${this.type(x, indent, ctx)})`).join(' & ');
    let types = Array.isArray(s.type) ? s.type : s.type ? [s.type] : [];
    if (types.length === 0) {
      if (s.properties) types = ['object'];
      else if (s.items) types = ['array'];
      else return 'unknown';
    }
    const parts = types.map((t) => {
      switch (t) {
        case 'string': return 'string';
        case 'integer':
        case 'number': return 'number';
        case 'boolean': return 'boolean';
        case 'null': return 'null';
        case 'array': {
          const inner = s.items ? this.type(s.items, indent, ctx) : 'unknown';
          return /^[A-Za-z0-9_$]+$/.test(inner) ? `${inner}[]` : `Array<${inner}>`;
        }
        case 'object': return this.object(s, indent, ctx);
        default: return 'unknown';
      }
    });
    return [...new Set(parts)].join(' | ');
  }

  object(s, indent, ctx) {
    const props = s.properties ?? {};
    const names = Object.keys(props).filter((n) => !(ctx === 'params' && isMcpFormat(n, props[n])));
    const ap = s.additionalProperties;
    if (names.length === 0) {
      if (ap && typeof ap === 'object') return `Record<string, ${this.type(ap, indent, ctx)}>`;
      return 'Record<string, unknown>';
    }
    const req = new Set(s.required ?? []);
    const inner = indent + '  ';
    let out = '{\n';
    for (const n of names) {
      const p = props[n];
      const d = p?.description ?? this.resolve(p)?.description;
      out += doc(d, inner, ctx === 'params' ? 0 : this.responseDocMax);
      let t = this.type(p, inner, ctx);
      // Live responses send null for many fields the spec declares non-null, so every
      // optional response field also admits null (verified with test/live.mjs).
      if (ctx === 'response' && !req.has(n) && !/(^|\| )null( \||$)/.test(t) && t !== 'unknown') t = `${t} | null`;
      out += `${inner}${key(n)}${req.has(n) ? '' : '?'}: ${t};\n`;
    }
    // Responses also carry fields the spec does not list yet; keep them reachable.
    if (ap === true || (ap && typeof ap === 'object') || ctx === 'response') {
      // Response objects may carry fields added after this SDK was generated.
      out += `${inner}[key: string]: unknown;\n`;
    }
    return out + indent + '}';
  }
}

function itemKeys(emitter, response) {
  const props = emitter.resolve(response)?.properties ?? {};
  const keys = [];
  for (const [k, v] of Object.entries(props)) {
    if (NON_ITEM_ARRAYS.has(k)) continue;
    const r = emitter.resolve(v);
    const types = Array.isArray(r?.type) ? r.type : [r?.type];
    if (!types.includes('array')) continue;
    const it = emitter.resolve(r.items);
    const itTypes = Array.isArray(it?.type) ? it.type : [it?.type];
    if (it && (itTypes.includes('object') || it.properties)) keys.push(k);
  }
  return keys;
}

const files = (await readdir(specsDir)).filter((f) => f.endsWith('.json') && !f.startsWith('_'));
const order = JSON.parse(await readFile(join(specsDir, '_platforms.json'), 'utf8')).map((p) => p.id);
const landing = Object.fromEntries(JSON.parse(await readFile(join(specsDir, '_platforms.json'), 'utf8')).map((p) => [p.id, p.docs]));
const ids = order.filter((id) => files.includes(`${id}.json`));

await mkdir(outDir, { recursive: true });
for (const f of await readdir(outDir)) await unlink(join(outDir, f));

const HEADER = '// Generated by scripts/generate.mjs from specs/*.json. Do not edit by hand.\n';
const platforms = [];
const tools = [];
let opCount = 0;

for (const id of ids) {
  const spec = JSON.parse(await readFile(join(specsDir, `${id}.json`), 'utf8'));
  const P = pascal(id);
  const prop = camel(id);
  const em = new Emitter(spec, P, { responseDocMax: 400 });
  const baseUrl = spec.servers?.[0]?.url ?? `https://api.fetchlayer.dev/${id}`;
  if (!baseUrl.endsWith(`/${id}`)) throw new Error(`${id}: unexpected server ${baseUrl}`);

  let ts = HEADER + `import type { Endpoint, PaginatedEndpoint, MediaEndpoint, OperationMeta } from '../types.js';\n\n`;

  for (const [name, schema] of Object.entries(spec.components?.schemas ?? {})) {
    if (name === 'Error') continue;
    ts += doc(schema.description, '');
    ts += `export type ${P}${pascal(name)} = ${em.type(schema, '', name.endsWith('Request') ? 'params' : 'response')};\n\n`;
  }

  const ops = [];
  for (const [path, item] of Object.entries(spec.paths)) {
    for (const [method, op] of Object.entries(item)) {
      // operationId is the docs id (e.g. youtube /comments/replies -> "replies").
      const opId = op.operationId ?? path.replace(/^\//, '');
      const opName = camel(opId);
      const T = `${P}${pascal(opName)}`;
      const meta = { method: method.toUpperCase(), path, docs: `https://fetchlayer.dev/documentation/${id}/endpoints/${opId}` };
      opCount++;
      if (method === 'get') {
        // Binary media proxy: query params in, raw Response out.
        const params = op.parameters?.filter((p) => p.in === 'query') ?? [];
        ts += doc(`Query parameters for GET ${id}${path}.`, '');
        ts += `export interface ${T}Params {\n`;
        for (const p of params) {
          ts += doc(p.description, '  ');
          ts += `  ${key(p.name)}${p.required ? '' : '?'}: ${em.type(p.schema, '  ', 'params')};\n`;
        }
        ts += '}\n\n';
        ops.push({ opName, T, meta: { ...meta, kind: 'media' }, op });
        continue;
      }
      const reqSchema = op.requestBody?.content?.['application/json']?.schema ?? { type: 'object', properties: {} };
      const resSchema = op.responses?.['200']?.content?.['application/json']?.schema ?? {};
      const reqResolved = em.resolve(reqSchema);
      const resResolved = em.resolve(resSchema);
      const reqProps = reqResolved.properties ?? {};
      const resProps = resResolved.properties ?? {};
      // A $ref to a component of the same name is already declared above.
      const reqType = em.type(reqSchema, '', 'params');
      if (reqType !== `${T}Params`) {
        ts += doc(`Request body for POST ${id}${path}: ${op.summary ?? ''}\n@see ${meta.docs}`, '');
        ts += `export type ${T}Params = ${reqType};\n\n`;
      }
      const resType = em.type(resSchema, '', 'response');
      if (resType !== `${T}Response`) {
        ts += doc(`Response of POST ${id}${path}.`, '');
        ts += `export type ${T}Response = ${resType};\n\n`;
      }

      // Cursor pagination: request param `cursor` (most) or `after` (Reddit); the next value
      // comes back in nextCursor, cursor (Douyin), or only inside nextPageUrl (some Reddit lists).
      const cursorParam = 'cursor' in reqProps ? 'cursor' : 'after' in reqProps ? 'after' : null;
      let cursorField = null;
      if (cursorParam) {
        if ('nextCursor' in resProps) cursorField = 'nextCursor';
        else if ('cursor' in resProps) cursorField = 'cursor';
        else if (cursorParam === 'after' && 'nextPageUrl' in resProps) cursorField = 'nextPageUrl';
      }
      const items = cursorField ? itemKeys(em, resSchema) : [];
      if (cursorField) {
        ts += `/** One item of a ${id}${path} page (${items.map((k) => `\`${k}\``).join(', ') || 'none'}). */\n`;
        ts += `export type ${T}Item = ${items.length ? items.map((k) => `NonNullable<${T}Response[${JSON.stringify(k)}]>[number]`).join(' | ') : 'never'};\n\n`;
      }
      ops.push({ opName, T, meta: { ...meta, kind: cursorField ? 'paginated' : 'call', cursorField, cursorParam: cursorField ? cursorParam : null, itemKeys: items }, op });

      // AI tool definition: the request schema, minus the MCP-only format switch.
      const params = JSON.parse(JSON.stringify(reqResolved));
      if (params.properties?.format && isMcpFormat('format', reqProps.format)) delete params.properties.format;
      params.type = 'object';
      params.properties ??= {};
      params.additionalProperties = false;
      let description = [op.summary, op.description].filter(Boolean).join('. ').replace(/\.\.\s/, '. ');
      if (description.length > 1000) description = description.slice(0, 1000).replace(/\s+\S*$/, '') + ' …';
      tools.push({ name: `${snake(id)}_${snake(opId)}`, platform: prop, operation: opName, description, parameters: params });
    }
  }

  // Platform interface + runtime metadata.
  ts += `/** ${DISPLAY[id] ?? spec.info.title} endpoints. Base URL: ${baseUrl}. Docs: https://fetchlayer.dev/documentation/${id} */\n`;
  ts += `export interface ${P}Api {\n`;
  for (const { opName, T, meta, op } of ops) {
    ts += doc(`${meta.method} ${path(meta)} — ${op.summary ?? ''}\n@see ${meta.docs}`, '  ');
    if (meta.kind === 'media') ts += `  ${key(opName)}: MediaEndpoint<${T}Params>;\n`;
    else if (meta.kind === 'paginated') ts += `  ${key(opName)}: PaginatedEndpoint<${T}Params, ${T}Response, ${T}Item>;\n`;
    else ts += `  ${key(opName)}: Endpoint<${T}Params, ${T}Response>;\n`;
  }
  ts += '}\n\n';
  function path(m) { return `${id}${m.path}`; }

  ts += `export const ${prop}Operations: Record<keyof ${P}Api, OperationMeta> = {\n`;
  for (const { opName, meta } of ops) {
    const m = { method: meta.method, path: meta.path, kind: meta.kind };
    if (meta.cursorField) m.cursorField = meta.cursorField;
    if (meta.cursorParam && meta.cursorParam !== 'cursor') m.cursorParam = meta.cursorParam;
    if (meta.itemKeys?.length) m.itemKeys = meta.itemKeys;
    ts += `  ${key(opName)}: ${JSON.stringify(m)},\n`;
  }
  ts += '};\n';

  await writeFile(join(outDir, `${id}.ts`), ts);
  platforms.push({ id, prop, P, display: DISPLAY[id] ?? spec.info.title, title: spec.info.title, landing: landing[id], ops: ops.map(({ opName, meta, op }) => ({ opName, ...meta, summary: op.summary ?? '' })) });
}

// Index: platform map + re-exports.
let idx = HEADER;
for (const p of platforms) idx += `import { ${p.prop}Operations, type ${p.P}Api } from './${p.id}.js';\n`;
idx += `import type { OperationMeta } from '../types.js';\n\n`;
for (const p of platforms) idx += `export type * from './${p.id}.js';\n`;
idx += `\n/** Every platform, keyed by its property on the client. */\nexport interface FetchLayerPlatforms {\n`;
for (const p of platforms) idx += `  /** ${p.display}: https://fetchlayer.dev/documentation/${p.id} */\n  readonly ${p.prop}: ${p.P}Api;\n`;
idx += '}\n\n';
idx += `export interface PlatformMeta {\n  /** API path segment, e.g. "google-maps". */\n  id: string;\n  /** Human name. */\n  name: string;\n  operations: Record<string, OperationMeta>;\n}\n\n`;
idx += `export const PLATFORMS: { readonly [K in keyof FetchLayerPlatforms]: PlatformMeta } = {\n`;
for (const p of platforms) idx += `  ${p.prop}: { id: ${JSON.stringify(p.id)}, name: ${JSON.stringify(p.display)}, operations: ${p.prop}Operations },\n`;
idx += '};\n\n';
idx += `export const PLATFORM_COUNT = ${platforms.length};\nexport const OPERATION_COUNT = ${opCount};\n`;
await writeFile(join(outDir, 'index.ts'), idx);

// Tool definitions (separate entry point so the main bundle stays small).
let tl = HEADER + `import type { ToolDefinition } from '../tools-types.js';\n\n`;
tl += `export const TOOL_DEFINITIONS: readonly ToolDefinition[] = ${JSON.stringify(tools)};\n`;
await writeFile(join(outDir, 'tools.ts'), tl);

// Machine-readable summary used to build the README table and llms.txt.
await writeFile(join(root, 'scripts', 'endpoints.json'), JSON.stringify(platforms.map(({ P, ...p }) => p), null, 2) + '\n');

console.log(`Generated ${platforms.length} platforms, ${opCount} operations, ${tools.length} tools.`);
