// Runtime smoke test for Bun and Deno (no network): the ESM build loads and calls through a stub fetch.
import { FetchLayer, PLATFORM_COUNT, RateLimitError } from '../dist/esm/index.js';
import { toOpenAITools } from '../dist/esm/tools.js';

const seen = [];
const fetch = async (url, init) => {
  seen.push([String(url), init.method]);
  return new Response(JSON.stringify({ items: [{ id: 1 }], nextCursor: null }), { headers: { 'content-type': 'application/json' } });
};
const fl = new FetchLayer({ apiKey: 'ss-smoke', fetch });
const res = await fl.reddit.search({ query: 'x' });
const items = [];
for await (const it of fl.reddit.search.items({ query: 'x' })) items.push(it);
const ok = PLATFORM_COUNT === 41 && res.items.length === 1 && items.length === 1 && seen[0][0] === 'https://api.fetchlayer.dev/reddit/search' && typeof RateLimitError === 'function' && toOpenAITools({ platforms: ['reddit'] }).length > 0;
if (!ok) throw new Error('smoke test failed: ' + JSON.stringify(seen));
console.log('smoke ok');
