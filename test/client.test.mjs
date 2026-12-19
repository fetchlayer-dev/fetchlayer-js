// Offline unit tests against the built ESM output (run `npm run build` first). No network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  FetchLayer,
  FetchLayerError,
  RateLimitError,
  ServiceUnavailableError,
  BadRequestError,
  AuthenticationError,
  InsufficientCreditsError,
  NotFoundError,
  ConnectionError,
  TimeoutError,
  parseRetryAfter,
  PLATFORMS,
  PLATFORM_COUNT,
  OPERATION_COUNT,
  VERSION,
} from '../dist/esm/index.js';
import { getTools, toOpenAITools, toOpenAIResponsesTools, toAnthropicTools, toVercelAITools, executeTool, TOOL_DEFINITIONS } from '../dist/esm/tools.js';

const KEY = 'ss-test-key';

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
}

/** A fetch stub that replays `responses` in order and records each call. */
function mockFetch(...responses) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url: String(url), init, body: init.body ? JSON.parse(init.body) : undefined });
    const next = responses.length > 1 ? responses.shift() : responses[0];
    if (next instanceof Error) throw next;
    return typeof next === 'function' ? next(url, init) : next.clone();
  };
  fn.calls = calls;
  return fn;
}

const client = (fetch, opts = {}) => new FetchLayer({ apiKey: KEY, fetch, maxRetryDelayMs: 50, ...opts });
const errBody = (code, retryable, extra = {}) => ({ error: `${code} happened`, code, retryable, requestId: 'req_1', ...extra });

test('exposes every platform from the specs', () => {
  assert.equal(PLATFORM_COUNT, 41);
  assert.ok(OPERATION_COUNT >= 300);
  const fl = client(mockFetch(json({})));
  for (const [prop, meta] of Object.entries(PLATFORMS)) {
    assert.equal(typeof fl[prop], 'object', prop);
    for (const name of Object.keys(meta.operations)) assert.equal(typeof fl[prop][name], 'function', `${prop}.${name}`);
  }
  assert.equal(typeof fl.twitter.search.pages, 'function');
  assert.equal(typeof fl.twitter.search.items, 'function');
  assert.equal(fl.twitter.tweetDetail.pages, undefined);
});

test('POSTs JSON to api.fetchlayer.dev/<platform>/<path> with a Bearer key', async () => {
  const fetch = mockFetch(json({ ok: 1 }));
  const res = await client(fetch).googleMaps.placeSearch({ query: 'pizza', location: 'Austin' });
  assert.deepEqual(res, { ok: 1 });
  const [call] = fetch.calls;
  assert.equal(call.url, 'https://api.fetchlayer.dev/google-maps/place-search');
  assert.equal(call.init.method, 'POST');
  assert.equal(call.init.headers.Authorization, `Bearer ${KEY}`);
  assert.equal(call.init.headers['Content-Type'], 'application/json');
  assert.match(call.init.headers['User-Agent'], new RegExp(`^fetchlayer-js/${VERSION.replaceAll('.', '\\.')}$`));
  assert.deepEqual(call.body, { query: 'pizza', location: 'Austin' });
});

test('custom baseUrl and headers', async () => {
  const fetch = mockFetch(json({}));
  await client(fetch, { baseUrl: 'http://localhost:9999/', headers: { 'X-Team': 'a' } }).reddit.search({ query: 'q' }, { headers: { 'X-Call': 'b' } });
  assert.equal(fetch.calls[0].url, 'http://localhost:9999/reddit/search');
  assert.equal(fetch.calls[0].init.headers['X-Team'], 'a');
  assert.equal(fetch.calls[0].init.headers['X-Call'], 'b');
});

test('reads FETCHLAYER_API_KEY from the environment and fails clearly without one', () => {
  const saved = process.env.FETCHLAYER_API_KEY;
  try {
    delete process.env.FETCHLAYER_API_KEY;
    assert.throws(() => new FetchLayer({ fetch: mockFetch(json({})) }), (e) => e instanceof FetchLayerError && e.code === 'missing_api_key');
    process.env.FETCHLAYER_API_KEY = 'ss-from-env';
    assert.doesNotThrow(() => new FetchLayer({ fetch: mockFetch(json({})) }));
  } finally {
    if (saved === undefined) delete process.env.FETCHLAYER_API_KEY;
    else process.env.FETCHLAYER_API_KEY = saved;
  }
});

test('never leaks the API key through JSON or inspection', async () => {
  const fl = client(mockFetch(json({})));
  assert.ok(!JSON.stringify(fl).includes(KEY));
  const { inspect } = await import('node:util');
  assert.ok(!inspect(fl).includes(KEY));
  assert.ok(!Object.keys(fl).some((k) => String(fl[k]).includes(KEY)));
});

test('timeoutMs body param passes through unchanged and extends the client timer', async () => {
  let seenSignal;
  const fetch = mockFetch((url, init) => {
    seenSignal = init.signal;
    return new Promise((resolve) => setTimeout(() => resolve(json({ done: true })), 120));
  });
  // Client limit 50 ms, but the API was given 1000 ms: the client must wait for it.
  const res = await client(fetch, { timeoutMs: 50 }).reddit.search({ query: 'q', timeoutMs: 1000 });
  assert.deepEqual(res, { done: true });
  assert.equal(fetch.calls[0].body.timeoutMs, 1000);
  assert.equal(seenSignal.aborted, false);
});

test('client-side timeout throws TimeoutError', async () => {
  const fetch = mockFetch((url, init) => new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))));
  await assert.rejects(client(fetch).reddit.search({ query: 'q' }, { timeoutMs: 20 }), (e) => e instanceof TimeoutError && e.code === 'client_timeout');
});

test('connection failures become ConnectionError and are not retried', async () => {
  const fetch = mockFetch(new TypeError('fetch failed'));
  await assert.rejects(client(fetch).reddit.search({ query: 'q' }), (e) => e instanceof ConnectionError && e.cause instanceof TypeError);
  assert.equal(fetch.calls.length, 1);
});

test('user AbortSignal cancels the call', async () => {
  const ac = new AbortController();
  const fetch = mockFetch((url, init) => new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(init.signal.reason))));
  const p = client(fetch).reddit.search({ query: 'q' }, { signal: ac.signal });
  ac.abort(new Error('stop'));
  await assert.rejects(p, /stop/);
});

test('typed errors carry status, code, retryable, requestId, missing and Retry-After', async () => {
  const cases = [
    [400, 'invalid_input', BadRequestError],
    [401, 'unauthorized', AuthenticationError],
    [402, 'insufficient_credits', InsufficientCreditsError],
    [404, 'not_found', NotFoundError],
  ];
  for (const [status, code, Cls] of cases) {
    const fetch = mockFetch(json(errBody(code, false, { missing: ['handle'] }), status, { 'x-request-id': 'req_1' }));
    await assert.rejects(client(fetch).twitter.userTweets({ handle: 'x' }), (e) => {
      assert.ok(e instanceof Cls, `${status} -> ${Cls.name}`);
      assert.ok(e instanceof FetchLayerError);
      assert.equal(e.status, status);
      assert.equal(e.code, code);
      assert.equal(e.retryable, false);
      assert.equal(e.requestId, 'req_1');
      assert.deepEqual(e.missing, ['handle']);
      assert.match(e.message, new RegExp(`${code} happened \\[${status} ${code}, request req_1\\]`));
      return true;
    });
    assert.equal(fetch.calls.length, 1, 'no retry on 4xx other than 429');
  }
});

test('a 429 is retried only when the API marks it retryable', async () => {
  // quota_exceeded is documented as 429 retryable:false: never retried.
  const f0 = mockFetch(json(errBody('quota_exceeded', false), 429, { 'retry-after': '1' }));
  await assert.rejects(client(f0).reddit.search({ query: 'q' }), (e) => e instanceof RateLimitError && e.code === 'quota_exceeded' && e.retryable === false);
  assert.equal(f0.calls.length, 1);
  // A 429 without a retryable flag is not retried either.
  const f1 = mockFetch(new Response('{"error":"slow down","code":"quota_exceeded"}', { status: 429 }));
  await assert.rejects(client(f1).reddit.search({ query: 'q' }), (e) => e.retryable === false);
  assert.equal(f1.calls.length, 1);
});

test('retries a 429 the API marks retryable, honouring Retry-After', async () => {
  const fetch = mockFetch(json(errBody('future_retryable_429', true), 429, { 'retry-after': '0' }), json({ ok: true }));
  const res = await client(fetch).reddit.search({ query: 'q' });
  assert.deepEqual(res, { ok: true });
  assert.equal(fetch.calls.length, 2);
});

test('retries a retryable 503 up to maxRetries, then throws ServiceUnavailableError', async () => {
  const fetch = mockFetch(json(errBody('accounts_unavailable', true), 503, { 'retry-after': '0' }));
  await assert.rejects(client(fetch, { maxRetries: 2 }).twitter.search({ query: 'q' }), (e) => {
    assert.ok(e instanceof ServiceUnavailableError);
    assert.equal(e.code, 'accounts_unavailable');
    assert.equal(e.retryAfterMs, 0);
    assert.equal(e.retryAfter, 0);
    return true;
  });
  assert.equal(fetch.calls.length, 3);
});

test('does not retry when retryable is false (spend cap) or retries are disabled', async () => {
  const f1 = mockFetch(json(errBody('spend_cap_reached', false), 429));
  await assert.rejects(client(f1).reddit.search({ query: 'q' }), RateLimitError);
  assert.equal(f1.calls.length, 1);
  const f2 = mockFetch(json(errBody('time_limit', true), 503, { 'retry-after': '0' }));
  await assert.rejects(client(f2, { maxRetries: 0 }).reddit.search({ query: 'q' }), ServiceUnavailableError);
  assert.equal(f2.calls.length, 1);
  const f3 = mockFetch(json(errBody('time_limit', true), 503, { 'retry-after': '0' }), json({ ok: 1 }));
  await assert.rejects(client(f3).reddit.search({ query: 'q' }, { maxRetries: 0 }), ServiceUnavailableError);
});

test('a Retry-After longer than maxRetryDelayMs throws instead of waiting', async () => {
  const fetch = mockFetch(json(errBody('temporarily_unavailable', true), 503, { 'retry-after': '30' }));
  const started = Date.now();
  await assert.rejects(client(fetch).reddit.search({ query: 'q' }), (e) => e instanceof ServiceUnavailableError && e.retryAfterMs === 30_000);
  assert.ok(Date.now() - started < 1000);
  assert.equal(fetch.calls.length, 1);
});

test('non-JSON error bodies still produce typed errors', async () => {
  const fetch = mockFetch(new Response('Bad gateway', { status: 502 }));
  await assert.rejects(client(fetch).reddit.search({ query: 'q' }), (e) => e.status === 502 && e.code === 'http_502' && e.retryable === true);
});

test('parseRetryAfter handles seconds and HTTP dates', () => {
  assert.equal(parseRetryAfter('3'), 3000);
  assert.equal(parseRetryAfter('1.5'), 1500);
  assert.equal(parseRetryAfter(null), undefined);
  assert.equal(parseRetryAfter('garbage'), undefined);
  const now = Date.parse('2026-01-01T00:00:00Z');
  assert.equal(parseRetryAfter('Thu, 01 Jan 2026 00:00:10 GMT', now), 10_000);
});

test('pages() follows nextCursor until it is null', async () => {
  const fetch = mockFetch(
    json({ tweets: [{ id: '1' }], nextCursor: 'c1' }),
    json({ tweets: [{ id: '2' }], nextCursor: 'c2' }),
    json({ tweets: [{ id: '3' }], nextCursor: null }),
  );
  const pages = [];
  for await (const page of client(fetch).twitter.userTweets.pages({ handle: 'nasa' })) pages.push(page);
  assert.equal(pages.length, 3);
  assert.deepEqual(fetch.calls.map((c) => c.body.cursor), [undefined, 'c1', 'c2']);
  assert.ok(fetch.calls.every((c) => c.body.handle === 'nasa'));
});

test('pages() stops on hasMore:false, a repeated cursor, and maxPages', async () => {
  const f1 = mockFetch(json({ items: [], nextCursor: 'x', hasMore: false }));
  let n = 0;
  for await (const _ of client(f1).reddit.search.pages({ query: 'q' })) n++;
  assert.equal(n, 1);

  const f2 = mockFetch(json({ items: [{}], nextCursor: 'same' }));
  n = 0;
  for await (const _ of client(f2).reddit.search.pages({ query: 'q' })) n++;
  assert.equal(n, 2, 'second identical cursor ends the loop');

  const f3 = mockFetch(json({ items: [{}], nextCursor: 'a' }), json({ items: [{}], nextCursor: 'b' }), json({ items: [{}], nextCursor: 'c' }));
  n = 0;
  for await (const _ of client(f3).reddit.search.pages({ query: 'q' }, { maxPages: 2 })) n++;
  assert.equal(n, 2);
  assert.equal(f3.calls.length, 2);
});

test('Reddit lists page with `after`, read from nextCursor or nextPageUrl', async () => {
  assert.equal(PLATFORMS.reddit.operations.search.cursorParam, 'after');
  assert.equal(PLATFORMS.reddit.operations.userPosts.cursorField, 'nextPageUrl');
  const f1 = mockFetch(json({ items: [{ id: 1 }], nextCursor: 't3_a' }), json({ items: [{ id: 2 }], nextCursor: null }));
  const items = [];
  for await (const it of client(f1).reddit.search.items({ query: 'q' })) items.push(it);
  assert.deepEqual(items, [{ id: 1 }, { id: 2 }]);
  assert.equal(f1.calls[1].body.after, 't3_a');
  assert.equal(f1.calls[1].body.cursor, undefined);

  const f2 = mockFetch(
    json({ items: [{ id: 1 }], nextPageUrl: 'https://api.fetchlayer.dev/reddit/user-posts?username=spez&limit=10&after=t3_xyz' }),
    json({ items: [{ id: 2 }], nextPageUrl: null }),
  );
  let n = 0;
  for await (const _ of client(f2).reddit.userPosts.pages({ username: 'spez' })) n++;
  assert.equal(n, 2);
  assert.equal(f2.calls[1].body.after, 't3_xyz');
});

test('items() flattens the list field across pages', async () => {
  const fetch = mockFetch(json({ tweets: [{ id: 'a' }, { id: 'b' }], profiles: [], nextCursor: 'c1' }), json({ tweets: [], profiles: [{ handle: 'p' }], nextCursor: null }));
  const items = [];
  for await (const item of client(fetch).twitter.search.items({ query: 'q' })) items.push(item);
  assert.deepEqual(items, [{ id: 'a' }, { id: 'b' }, { handle: 'p' }]);
});

test('Douyin pagination uses the response "cursor" field', async () => {
  assert.equal(PLATFORMS.douyin.operations.videoComments.cursorField, 'cursor');
  const fetch = mockFetch(json({ comments: [{ id: 1 }], cursor: 'd1', hasMore: true }), json({ comments: [{ id: 2 }], cursor: null, hasMore: false }));
  const items = [];
  for await (const c of client(fetch).douyin.videoComments.items({ video: '1' })) items.push(c);
  assert.deepEqual(items, [{ id: 1 }, { id: 2 }]);
  assert.equal(fetch.calls[1].body.cursor, 'd1');
});

test('media endpoints GET with a query string and return the raw Response', async () => {
  const fetch = mockFetch(new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'image/jpeg' } }));
  const res = await client(fetch).instagram.media({ url: 'https://cdn.example/a.jpg' });
  assert.equal(fetch.calls[0].init.method, 'GET');
  assert.equal(fetch.calls[0].url, 'https://api.fetchlayer.dev/instagram/media?url=https%3A%2F%2Fcdn.example%2Fa.jpg');
  assert.equal(fetch.calls[0].init.body, undefined);
  assert.deepEqual([...new Uint8Array(await res.arrayBuffer())], [1, 2, 3]);
});

test('request() and paginate() reach routes by name', async () => {
  const fetch = mockFetch(json({ a: 1, nextCursor: null }));
  const fl = client(fetch);
  assert.deepEqual(await fl.request('POST', 'reddit', 'search', { query: 'q' }), { a: 1, nextCursor: null });
  assert.equal(fetch.calls[0].url, 'https://api.fetchlayer.dev/reddit/search');
  const pages = [];
  for await (const p of fl.paginate('reddit', '/search', { query: 'q' })) pages.push(p);
  assert.equal(pages.length, 1);
});

test('tool definitions: one per POST route, valid names and schemas', () => {
  assert.ok(TOOL_DEFINITIONS.length >= 280);
  const names = new Set();
  for (const t of TOOL_DEFINITIONS) {
    assert.match(t.name, /^[a-z0-9_]{1,64}$/, t.name);
    assert.ok(!names.has(t.name), `duplicate ${t.name}`);
    names.add(t.name);
    assert.equal(t.parameters.type, 'object');
    assert.ok(t.description.length > 10 && t.description.length <= 1010, t.name);
    assert.ok(!('format' in t.parameters.properties) || !/^json or markdown/i.test(t.parameters.properties.format.description ?? ''), `${t.name} keeps the MCP-only format param`);
  }
  assert.ok(names.has('twitter_search') && names.has('google_maps_place_search') && names.has('reddit_post'));
});

test('tool adapters and executeTool', async () => {
  assert.equal(getTools({ platforms: ['reddit'] }).length, Object.values(PLATFORMS.reddit.operations).filter((o) => o.kind !== 'media').length);
  assert.throws(() => getTools({ names: ['nope'] }), /Unknown FetchLayer tool/);
  const [oa] = toOpenAITools({ names: ['twitter_search'] });
  assert.equal(oa.type, 'function');
  assert.equal(oa.function.name, 'twitter_search');
  assert.equal(toOpenAIResponsesTools({ names: ['twitter_search'] })[0].name, 'twitter_search');
  assert.ok(toAnthropicTools({ names: ['twitter_search'] })[0].input_schema.properties.query);

  const fetch = mockFetch(json({ tweets: [] }));
  const fl = client(fetch);
  await executeTool(fl, 'twitter_search', '{"query":"bun"}');
  assert.equal(fetch.calls[0].url, 'https://api.fetchlayer.dev/twitter/search');
  assert.deepEqual(fetch.calls[0].body, { query: 'bun' });

  const tools = toVercelAITools(fl, { jsonSchema: (s) => ({ wrapped: s }), names: ['reddit_search'] });
  assert.deepEqual(Object.keys(tools), ['reddit_search']);
  assert.ok(tools.reddit_search.inputSchema.wrapped.properties);
  await tools.reddit_search.execute({ query: 'x' });
  assert.equal(fetch.calls[1].url, 'https://api.fetchlayer.dev/reddit/search');
});

test('CommonJS build works with require()', () => {
  const require = createRequire(import.meta.url);
  const cjs = require('../dist/cjs/index.js');
  assert.equal(typeof cjs.FetchLayer, 'function');
  assert.equal(cjs.default, cjs.FetchLayer);
  const tools = require('../dist/cjs/tools.js');
  assert.equal(typeof tools.toOpenAITools, 'function');
});
