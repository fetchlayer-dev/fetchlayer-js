// node examples/quickstart.mjs   (needs FETCHLAYER_API_KEY)
import { FetchLayer } from '@fetchlayer/sdk';

const fl = new FetchLayer(); // reads FETCHLAYER_API_KEY
const { items } = await fl.reddit.search({ query: 'typescript sdk', limit: 5 });
for (const post of items ?? []) console.log(post.score, post.title);
