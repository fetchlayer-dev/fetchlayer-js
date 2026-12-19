// The README's code snippets, compiled against the generated types (npm run typecheck).
import { FetchLayer, FetchLayerError, RateLimitError } from '../src/index.js';
import { toOpenAITools } from '../src/tools.js';

const fl = new FetchLayer();
declare const url: string;

async function readme() {
  const { items } = await fl.reddit.search({ query: 'typescript sdk', limit: 5 });
  for (const post of items ?? []) console.log(post.score, post.title);

  const { tweets } = await fl.twitter.userTweets({ handle: 'NASA' });
  console.log(tweets?.[0]?.text, tweets?.[0]?.counts?.likes);
  const { places } = await fl.googleMaps.placeSearch({ query: 'coffee', location: 'Austin, TX' });
  const { products } = await fl.amazon.searchProducts({ query: 'mechanical keyboard', marketplace: 'com' });
  void places, products;

  for await (const page of fl.twitter.followers.pages({ handle: 'NASA' }, { maxPages: 3 })) console.log(page.profiles?.length, page.nextCursor);
  for await (const tweet of fl.twitter.userTweets.items({ handle: 'NASA' }, { maxPages: 2 })) console.log(tweet.text);

  try {
    await fl.twitter.search({ query: 'bun' });
  } catch (e) {
    if (e instanceof RateLimitError) console.log(`retry in ${e.retryAfter}s`);
    else if (e instanceof FetchLayerError) console.log(e.status, e.code, e.retryable, e.requestId);
  }
  await fl.reddit.post({ url }, { maxRetries: 0 });
  await fl.instagram.userPosts({ username: 'nasa', timeoutMs: 25_000 });
  await fl.reddit.search({ query: 'bun' }, { timeoutMs: 10_000, signal: AbortSignal.timeout(15_000) });
  const res = await fl.twitter.search({ query: 'from:NASA', prioritize: 'completeness', partialResults: true, timeoutMs: 20_000 });
  if (res.partial) console.log(res.nextCursor);
  await fl.trustpilot.companyProfile({ company: 'notion.so' });
  toOpenAITools({ platforms: ['googleMaps'] });
}
void readme;
