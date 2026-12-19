// Compile-time checks (npm run typecheck). Never executed.
import FetchLayer, { type TwitterUserTweetsResponse, type TwitterSearchItem, RateLimitError } from '../src/index.js';
import { toOpenAITools } from '../src/tools.js';

declare const fl: FetchLayer;

async function checks() {
  // Required params are enforced.
  // @ts-expect-error handle is required
  await fl.twitter.userTweets({});
  // @ts-expect-error unknown param
  await fl.twitter.userTweets({ handle: 'nasa', nope: 1 });

  const page: TwitterUserTweetsResponse = await fl.twitter.userTweets({ handle: 'nasa', timeoutMs: 20_000 });
  // Optional response fields admit null (the live API sends null for many of them).
  const cursor: string | null | undefined = page.nextCursor;
  void cursor;
  const text: string | null | undefined = page.tweets?.[0]?.text;
  void text;
  // Undeclared response fields stay reachable as unknown.
  const extra: unknown = page.someFutureField;
  void extra;

  for await (const item of fl.twitter.search.items({ query: 'x' }, { maxPages: 2 })) {
    const t: TwitterSearchItem = item;
    void t;
  }

  // Routes with only optional params can be called without arguments.
  await fl.threads.trendingTopics();

  // Media endpoints resolve to a Response.
  const res: Response = await fl.instagram.media({ url: 'https://example.com/a.jpg' });
  void res;

  // Non-paginated routes have no pages().
  // @ts-expect-error tweetDetail is not paginated
  fl.twitter.tweetDetail.pages;

  try {
    await fl.reddit.search({ query: 'x' });
  } catch (e) {
    if (e instanceof RateLimitError) {
      const s: number | undefined = e.retryAfter;
      const code: string = e.code;
      void s, code;
    }
  }

  const tools = toOpenAITools({ platforms: ['reddit'] });
  const name: string = tools[0]!.function.name;
  void name;
}
void checks;
