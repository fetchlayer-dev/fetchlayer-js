/** Per-call options, accepted as the last argument of every endpoint method. */
export interface RequestOptions {
  /** Abort the call (and any retry wait) with your own signal. */
  signal?: AbortSignal;
  /**
   * Client-side time limit for one HTTP attempt, in milliseconds. Defaults to the
   * client's `timeoutMs`. This is not the API's `timeoutMs` body parameter: set that
   * in the params object (see the README, "Timeouts").
   */
  timeoutMs?: number;
  /** Overrides the client's `maxRetries` for this call. */
  maxRetries?: number;
  /** Extra HTTP headers for this call. */
  headers?: Record<string, string>;
}

/** Options for `.pages()` and `.items()` iteration. */
export interface PaginateOptions extends RequestOptions {
  /** Stop after this many pages (each page is one billed request). Default: no limit. */
  maxPages?: number;
}

type Args<P, O> = {} extends P ? [params?: P, options?: O] : [params: P, options?: O];

/** A single API call: `await fl.reddit.post({ url })`. */
export interface Endpoint<P, R> {
  (...args: Args<P, RequestOptions>): Promise<R>;
}

/**
 * A cursor-paginated call. Call it for one page, or iterate:
 *
 * ```ts
 * for await (const page of fl.twitter.userTweets.pages({ user: 'nasa' }, { maxPages: 3 })) { … }
 * for await (const tweet of fl.twitter.userTweets.items({ user: 'nasa' }, { maxPages: 3 })) { … }
 * ```
 */
export interface PaginatedEndpoint<P, R, I> extends Endpoint<P, R> {
  /** Yields each response page, following `nextCursor` until there is none. */
  pages(...args: Args<P, PaginateOptions>): AsyncIterableIterator<R>;
  /** Yields every item across pages (the page's list field, e.g. `tweets`). */
  items(...args: Args<P, PaginateOptions>): AsyncIterableIterator<I>;
}

/** A binary media download (GET). Resolves to the raw `Response`; read it with `.arrayBuffer()` or `.body`. */
export interface MediaEndpoint<P> {
  (params: P, options?: RequestOptions): Promise<Response>;
}

/** Runtime description of one operation, generated from the OpenAPI spec. */
export interface OperationMeta {
  method: 'GET' | 'POST';
  /** Path under the platform, e.g. "/user-tweets". */
  path: string;
  kind: 'call' | 'paginated' | 'media';
  /** Response field holding the next cursor: "nextCursor", "cursor" (Douyin) or "nextPageUrl" (some Reddit lists). */
  cursorField?: string;
  /** Request param that takes the cursor. Default "cursor"; Reddit uses "after". */
  cursorParam?: string;
  /** Response fields that hold the page's items, in priority order. */
  itemKeys?: string[];
}
