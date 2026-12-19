import { FetchLayer, FetchLayerError, RateLimitError, InsufficientCreditsError, BadRequestError } from '@fetchlayer/sdk';

const fl = new FetchLayer({
  maxRetries: 3, // retryable 429/503 answers are retried, honouring Retry-After
  timeoutMs: 60_000, // client-side limit per attempt
});

try {
  // timeoutMs in the params is the API's own time budget for this request (passed through as-is).
  const res = await fl.twitter.search({
    query: 'from:NASA moon',
    product: 'Latest',
    prioritize: 'completeness',
    partialResults: true, // return what is ready within timeoutMs; partial: true means more via nextCursor
    timeoutMs: 20_000,
  });
  console.log(res.tweets?.length, 'tweets; partial:', res.partial);
} catch (e) {
  if (e instanceof RateLimitError) console.error(`Rate limited (${e.code}); retry after ${e.retryAfter}s`);
  else if (e instanceof InsufficientCreditsError) console.error('Out of credits: https://fetchlayer.dev/pricing');
  else if (e instanceof BadRequestError) console.error('Fix the request:', e.message, e.missing);
  else if (e instanceof FetchLayerError) console.error(e.status, e.code, e.retryable, e.requestId);
  else throw e;
}
