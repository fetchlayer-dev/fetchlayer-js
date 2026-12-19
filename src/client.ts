import { ConnectionError, FetchLayerError, TimeoutError, errorFromResponse } from './errors.js';
import { PLATFORMS, type FetchLayerPlatforms } from './generated/index.js';
import type { OperationMeta, PaginateOptions, RequestOptions } from './types.js';
import { VERSION } from './version.js';

export const DEFAULT_BASE_URL = 'https://api.fetchlayer.dev';
/** Default client-side limit per attempt. Long enough for `maxItems` calls, which can run ~90 s. */
export const DEFAULT_TIMEOUT_MS = 120_000;
export const DEFAULT_MAX_RETRIES = 2;
export const DEFAULT_MAX_RETRY_DELAY_MS = 60_000;

/** Extra time the client waits beyond a `timeoutMs` body param, so the API can answer first. */
const SERVER_TIMEOUT_GRACE_MS = 5_000;

export interface FetchLayerOptions {
  /** Your API key (ss-…). Defaults to the FETCHLAYER_API_KEY environment variable where one exists. */
  apiKey?: string;
  /** Default https://api.fetchlayer.dev */
  baseUrl?: string;
  /** Client-side time limit per HTTP attempt, in ms. Default 120000. */
  timeoutMs?: number;
  /** Retries 429/503 answers the API marks `retryable: true`, honouring Retry-After. Default 2. 0 disables. */
  maxRetries?: number;
  /** Never wait longer than this before a retry; a longer Retry-After throws instead. Default 60000. */
  maxRetryDelayMs?: number;
  /** Custom fetch (for proxies, tests, or runtimes without a global fetch). */
  fetch?: typeof globalThis.fetch;
  /** Headers sent with every request. */
  headers?: Record<string, string>;
}

type Json = Record<string, unknown>;

function readEnvKey(): string | undefined {
  const g = globalThis as { process?: { env?: Record<string, string | undefined> }; Deno?: { env?: { get(k: string): string | undefined } } };
  try {
    return g.process?.env?.FETCHLAYER_API_KEY ?? g.Deno?.env?.get('FETCHLAYER_API_KEY');
  } catch {
    return undefined; // Deno without --allow-env
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal!.reason);
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * The FetchLayer client. One instance covers every platform:
 *
 * ```ts
 * const fl = new FetchLayer({ apiKey: process.env.FETCHLAYER_API_KEY });
 * const { tweets } = await fl.twitter.search({ query: 'typescript' });
 * ```
 */
export class FetchLayer {
  readonly baseUrl: string;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly maxRetryDelayMs: number;
  readonly #apiKey: string;
  readonly #fetch: typeof globalThis.fetch;
  readonly #headers: Record<string, string>;

  constructor(options: FetchLayerOptions = {}) {
    const apiKey = (options.apiKey ?? readEnvKey())?.trim();
    if (!apiKey) {
      throw new FetchLayerError(
        'Missing FetchLayer API key. Pass { apiKey } or set FETCHLAYER_API_KEY. Get one at https://fetchlayer.dev/signin',
        { code: 'missing_api_key' },
      );
    }
    const fetchImpl = options.fetch ?? globalThis.fetch;
    if (typeof fetchImpl !== 'function') {
      throw new FetchLayerError('No fetch implementation found. Use Node 18+, or pass { fetch }.', { code: 'missing_fetch' });
    }
    this.#apiKey = apiKey;
    this.#fetch = fetchImpl.bind(globalThis);
    this.#headers = { ...options.headers };
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? DEFAULT_MAX_RETRY_DELAY_MS;

    for (const [prop, platform] of Object.entries(PLATFORMS)) {
      const api: Record<string, unknown> = {};
      for (const [name, op] of Object.entries(platform.operations)) {
        api[name] = this.#bind(platform.id, op);
      }
      Object.defineProperty(this, prop, { value: Object.freeze(api), enumerable: true });
    }
  }

  /** Keeps the key out of console.log / JSON output. */
  toJSON() {
    return { baseUrl: this.baseUrl, timeoutMs: this.timeoutMs, maxRetries: this.maxRetries };
  }

  [Symbol.for('nodejs.util.inspect.custom')]() {
    return `FetchLayer ${JSON.stringify(this.toJSON())}`;
  }

  /**
   * Low-level call for any route, including ones newer than this SDK:
   * `fl.request('POST', 'reddit', '/search', { query: 'bun' })`.
   */
  async request<T = Json>(method: 'GET' | 'POST', platform: string, path: string, params: object = {}, options: RequestOptions = {}): Promise<T> {
    const response = await this.#send(method, platform, path, params as Json, options);
    const text = await response.text();
    if (!text) return {} as T;
    try {
      return JSON.parse(text) as T;
    } catch (cause) {
      throw new FetchLayerError(`Invalid JSON from ${platform}${path}`, {
        status: response.status,
        code: 'invalid_json',
        requestId: response.headers.get('x-request-id') ?? undefined,
        body: text.slice(0, 1000),
        cause,
      });
    }
  }

  /** Follows the cursor of any paginated route, yielding each page. */
  async *paginate<T = Json>(
    platform: string,
    path: string,
    params: object = {},
    options: PaginateOptions & { cursorField?: string; cursorParam?: string } = {},
  ): AsyncIterableIterator<T> {
    const { maxPages = Infinity, cursorField = 'nextCursor', cursorParam = 'cursor', ...requestOptions } = options;
    const seen = new Set<string>();
    let body = { ...(params as Json) };
    for (let n = 0; n < maxPages; n++) {
      const page = await this.request<Json>('POST', platform, path, body, requestOptions);
      yield page as T;
      let next = page[cursorField];
      if (typeof next === 'string' && /^https?:\/\//.test(next)) {
        // A next-page URL: the cursor is its query param (e.g. Reddit's ?after=t3_…).
        try {
          next = new URL(next).searchParams.get(cursorParam);
        } catch {
          next = null;
        }
      }
      if (typeof next !== 'string' || next === '' || page.hasMore === false || seen.has(next)) return;
      seen.add(next);
      body = { ...body, [cursorParam]: next };
    }
  }

  #bind(platformId: string, op: OperationMeta) {
    if (op.kind === 'media') {
      return (params: Json, options?: RequestOptions) => this.#send('GET', platformId, op.path, params, options ?? {});
    }
    const call = (params?: Json, options?: RequestOptions) => this.request('POST', platformId, op.path, params ?? {}, options);
    if (op.kind !== 'paginated') return call;
    const pages = (params?: Json, options?: PaginateOptions) =>
      this.paginate(platformId, op.path, params ?? {}, { ...options, cursorField: op.cursorField, cursorParam: op.cursorParam });
    const keys = op.itemKeys ?? [];
    async function* items(params?: Json, options?: PaginateOptions) {
      for await (const page of pages(params, options)) {
        for (const key of keys) {
          const list = (page as Json)[key];
          if (Array.isArray(list) && list.length > 0) {
            yield* list;
            break;
          }
        }
      }
    }
    return Object.assign(call, { pages, items });
  }

  async #send(method: 'GET' | 'POST', platform: string, path: string, params: Json, options: RequestOptions): Promise<Response> {
    let url = `${this.baseUrl}/${platform}${path.startsWith('/') ? path : `/${path}`}`;
    const headers: Record<string, string> = {
      Accept: 'application/json',
      Authorization: `Bearer ${this.#apiKey}`,
      'User-Agent': `fetchlayer-js/${VERSION}`,
      ...this.#headers,
      ...options.headers,
    };
    let body: string | undefined;
    if (method === 'GET') {
      const qs = new URLSearchParams();
      for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) qs.set(k, String(v));
      const s = qs.toString();
      if (s) url += `?${s}`;
    } else {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(params);
    }

    // If the caller gave the API a time budget (timeoutMs body param), wait at least that long plus a grace period.
    let timeoutMs = options.timeoutMs ?? this.timeoutMs;
    const serverTimeout = typeof params.timeoutMs === 'number' ? params.timeoutMs : undefined;
    if (serverTimeout !== undefined && timeoutMs < serverTimeout + SERVER_TIMEOUT_GRACE_MS) timeoutMs = serverTimeout + SERVER_TIMEOUT_GRACE_MS;
    const maxRetries = options.maxRetries ?? this.maxRetries;

    for (let attempt = 0; ; attempt++) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);
      const onAbort = () => controller.abort(options.signal?.reason);
      if (options.signal?.aborted) onAbort();
      options.signal?.addEventListener('abort', onAbort, { once: true });

      let response: Response;
      try {
        response = await this.#fetch(url, { method, headers, body, signal: controller.signal });
      } catch (cause) {
        if (options.signal?.aborted) throw options.signal.reason ?? cause;
        if (timedOut) {
          throw new TimeoutError(`No answer from ${platform}${path} within ${timeoutMs} ms (client-side limit)`, {
            code: 'client_timeout',
            retryable: true,
            cause,
          });
        }
        throw new ConnectionError(`Could not reach ${url}: ${(cause as Error)?.message ?? cause}`, {
          code: 'connection_error',
          retryable: true,
          cause,
        });
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener('abort', onAbort);
      }

      if (response.ok) return response;

      const text = await response.text().catch(() => '');
      let parsed: unknown = text;
      try {
        parsed = text ? JSON.parse(text) : undefined;
      } catch {
        /* keep text */
      }
      const error = errorFromResponse(response, parsed);
      const canRetry = (response.status === 429 || response.status === 503) && error.retryable && attempt < maxRetries;
      if (!canRetry) throw error;
      const delay = error.retryAfterMs ?? Math.min(1000 * 2 ** attempt, 8000) + Math.floor(Math.random() * 250);
      if (delay > this.maxRetryDelayMs) throw error;
      await sleep(delay, options.signal);
    }
  }
}

// The platform properties are attached in the constructor from generated metadata.
export interface FetchLayer extends FetchLayerPlatforms {}
