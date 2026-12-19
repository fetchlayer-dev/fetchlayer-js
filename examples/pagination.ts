// Cursor pagination: every paginated method has .pages() and .items().
// Each page is one billed request, so cap it with maxPages.
import { FetchLayer } from '@fetchlayer/sdk';

const fl = new FetchLayer();

// Page by page
for await (const page of fl.twitter.userTweets.pages({ handle: 'NASA' }, { maxPages: 2 })) {
  console.log(`${page.tweets?.length ?? 0} tweets, next cursor: ${page.nextCursor ?? 'none'}`);
}

// Item by item, across pages
for await (const tweet of fl.twitter.userTweets.items({ handle: 'NASA' }, { maxPages: 2 })) {
  console.log(tweet.counts?.likes, tweet.text?.slice(0, 80));
}

// Or resume by hand with the cursor
const first = await fl.twitter.followers({ handle: 'NASA' });
if (first.hasMore && first.nextCursor) {
  const second = await fl.twitter.followers({ handle: 'NASA', cursor: first.nextCursor });
  console.log(second.profiles?.length);
}
