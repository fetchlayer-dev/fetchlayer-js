// The AGENTS.md recipes, compiled against the generated types (npm run typecheck).
import { FetchLayer, FetchLayerError } from '../src/index.js';
import { toOpenAITools, executeTool } from '../src/tools.js';

const fl = new FetchLayer();
declare const call: { function: { name: string; arguments: string } };

async function recipes() {
  const { places } = await fl.googleMaps.placeSearch({ query: 'coffee', location: 'Austin, TX' });
  const top = [...(places ?? [])]
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    .slice(0, 5)
    .map((p) => ({ name: p.name, rating: p.rating, reviews: p.reviewCount }));
  void top;

  const post = await fl.reddit.post({ url: 'https://www.reddit.com/r/programming/comments/173viwj/', commentLimit: 20 });
  console.log(post.title, post.score, post.bodyText);
  for (const c of post.comments ?? []) console.log(c.author, c.score, c.bodyText);

  const tweets = [];
  for await (const t of fl.twitter.userTweets.items({ handle: 'NASA' }, { maxPages: 3 })) tweets.push(t);
  console.log(tweets.length, tweets[0]?.text, tweets[0]?.counts?.likes);

  const [reddit, x] = await Promise.all([
    fl.reddit.search({ query: 'bun runtime', sort: 'top', time: 'week', limit: 10 }),
    fl.twitter.search({ query: 'bun runtime', product: 'Top' }),
  ]);
  const merged = [
    ...(reddit.items ?? []).map((p) => ({ source: 'reddit', text: p.title, score: p.score ?? 0, url: p.url })),
    ...(x.tweets ?? []).map((t) => ({ source: 'x', text: t.text, score: t.counts?.likes ?? 0, url: t.url })),
  ].sort((a, b) => b.score - a.score);
  void merged;

  try {
    await fl.twitter.search({ query: 'bun' }, { maxRetries: 0 });
  } catch (e) {
    if (e instanceof FetchLayerError && e.retryable) await new Promise((r) => setTimeout(r, e.retryAfterMs ?? 2000));
    else throw e;
  }

  const tools = toOpenAITools({ platforms: ['reddit', 'googleMaps'] });
  void tools;
  await executeTool(fl, call.function.name, call.function.arguments);
  await fl.request('POST', 'reddit', '/search', { query: 'x' });
}
void recipes;
