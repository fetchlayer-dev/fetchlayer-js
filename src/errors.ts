/**
 * The error body every FetchLayer route returns. Branch on `code` and `retryable`,
 * not on the message text.
 */
export interface ApiErrorBody {
  error: string;
  status?: number;
  /** Stable kind: invalid_input, unauthorized, insufficient_credits, quota_exceeded, time_limit, … */
  code: string;
  retryable: boolean;
  requestId: string;
  /** With invalid_input: the parameters that were missing. */
  missing?: string[];
  [key: string]: unknown;
}

export interface FetchLayerErrorInit {
  status?: number;
  code?: string;
  retryable?: boolean;
  requestId?: string;
  retryAfterMs?: number;
  missing?: string[];
  body?: unknown;
  headers?: Headers;
  cause?: unknown;
}

/** Base class of every error this SDK throws. */
export class FetchLayerError extends Error {
  /** HTTP status; undefined for connection errors and client-side timeouts. */
  readonly status?: number;
  /** The API's stable error code (e.g. "quota_exceeded"), or "connection_error" / "client_timeout". */
  readonly code: string;
  /** Whether asking again can succeed. */
  readonly retryable: boolean;
  /** The request id (X-Request-Id). Quote it when reporting a problem. */
  readonly requestId?: string;
  /** Parsed Retry-After header, in milliseconds. */
  readonly retryAfterMs?: number;
  /** With invalid_input: the parameters that were missing. */
  readonly missing?: string[];
  /** The raw response body (parsed JSON when possible). */
  readonly body?: unknown;
  readonly headers?: Headers;

  constructor(message: string, init: FetchLayerErrorInit = {}) {
    super(message, init.cause === undefined ? undefined : { cause: init.cause });
    this.name = new.target.name;
    this.status = init.status;
    this.code = init.code ?? 'unknown_error';
    this.retryable = init.retryable ?? false;
    this.requestId = init.requestId;
    this.retryAfterMs = init.retryAfterMs;
    this.missing = init.missing;
    this.body = init.body;
    this.headers = init.headers;
  }

  /** Retry-After in whole seconds, as the header sent it. */
  get retryAfter(): number | undefined {
    return this.retryAfterMs === undefined ? undefined : Math.ceil(this.retryAfterMs / 1000);
  }
}

/** HTTP error answered by the API (4xx/5xx). */
export class APIError extends FetchLayerError {}
/** 400: the parameters were refused. See `missing` and the message for what to change. */
export class BadRequestError extends APIError {}
/** 401: missing or invalid API key. */
export class AuthenticationError extends APIError {}
/** 402: out of credits. */
export class InsufficientCreditsError extends APIError {}
/** 403: the key may not use this route. */
export class PermissionDeniedError extends APIError {}
/** 404: the target does not exist or is not public. */
export class NotFoundError extends APIError {}
/** 429: your account's quota (quota_exceeded) or spend cap (spend_cap_reached). Neither is retryable: check `retryable` before retrying. */
export class RateLimitError extends APIError {}
/** 5xx other than 503. */
export class InternalServerError extends APIError {}
/** 503: temporarily unavailable, time_limit, results_not_ready, … Usually retryable. */
export class ServiceUnavailableError extends APIError {}
/** The request never got an HTTP answer (DNS, TLS, connection reset, …). */
export class ConnectionError extends FetchLayerError {}
/** The client-side time limit ran out before the API answered. */
export class TimeoutError extends FetchLayerError {}

const BY_STATUS: Record<number, typeof APIError> = {
  400: BadRequestError,
  401: AuthenticationError,
  402: InsufficientCreditsError,
  403: PermissionDeniedError,
  404: NotFoundError,
  429: RateLimitError,
  503: ServiceUnavailableError,
};

/** Parses a Retry-After header (seconds or an HTTP date) into milliseconds. */
export function parseRetryAfter(value: string | null, now = Date.now()): number | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) return Math.round(Number(trimmed) * 1000);
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, date - now);
}

function isErrorBody(body: unknown): body is Partial<ApiErrorBody> {
  return typeof body === 'object' && body !== null && !Array.isArray(body);
}

export function errorFromResponse(response: Response, body: unknown): APIError {
  const status = response.status;
  const b = isErrorBody(body) ? body : {};
  const requestId = (typeof b.requestId === 'string' ? b.requestId : undefined) ?? response.headers.get('x-request-id') ?? undefined;
  const code = typeof b.code === 'string' ? b.code : `http_${status}`;
  // Trust the API's flag. Without one, only 5xx count as retryable (a 429 such as quota_exceeded is not).
  const retryable = typeof b.retryable === 'boolean' ? b.retryable : status >= 500;
  const text = typeof b.error === 'string' ? b.error : typeof body === 'string' && body ? body.slice(0, 300) : `HTTP ${status} ${response.statusText}`.trim();
  const Cls = BY_STATUS[status] ?? (status >= 500 ? InternalServerError : APIError);
  return new Cls(`${text} [${status} ${code}${requestId ? `, request ${requestId}` : ''}]`, {
    status,
    code,
    retryable,
    requestId,
    retryAfterMs: parseRetryAfter(response.headers.get('retry-after')),
    missing: Array.isArray(b.missing) ? (b.missing as string[]) : undefined,
    body,
    headers: response.headers,
  });
}
