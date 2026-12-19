# FetchLayer JavaScript & TypeScript SDK

<p align="center">
<a href="https://fetchlayer.dev/documentation/integrations/ai-agents#sdk-js">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/fetchlayer-dev/fetchlayer-js/main/assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/fetchlayer-dev/fetchlayer-js/main/assets/banner-light.svg">
  <img alt="FetchLayer for TypeScript: official SDK for 41 platforms" src="https://raw.githubusercontent.com/fetchlayer-dev/fetchlayer-js/main/assets/banner.png" width="100%">
</picture>
</a>
</p>

<p align="center">
<a href="https://fetchlayer.dev/"><picture><source media="(prefers-color-scheme: light)" srcset="https://fetchlayer.dev/api/badge/tile/requests.svg?theme=light"><img alt="FetchLayer Requests today (live)" src="https://fetchlayer.dev/api/badge/tile/requests.svg?theme=dark" width="200"></picture></a>&nbsp;
<a href="https://status.fetchlayer.dev/"><picture><source media="(prefers-color-scheme: light)" srcset="https://fetchlayer.dev/api/badge/tile/uptime.svg?theme=light"><img alt="FetchLayer Uptime, 30 days (live)" src="https://fetchlayer.dev/api/badge/tile/uptime.svg?theme=dark" width="200"></picture></a>&nbsp;
<a href="https://fetchlayer.dev/mcp"><picture><source media="(prefers-color-scheme: light)" srcset="https://fetchlayer.dev/api/badge/tile/mcp-tools.svg?theme=light"><img alt="FetchLayer MCP tools (live)" src="https://fetchlayer.dev/api/badge/tile/mcp-tools.svg?theme=dark" width="200"></picture></a>&nbsp;
<a href="https://fetchlayer.dev/documentation"><picture><source media="(prefers-color-scheme: light)" srcset="https://fetchlayer.dev/api/badge/tile/platforms.svg?theme=light"><img alt="FetchLayer Platforms (live)" src="https://fetchlayer.dev/api/badge/tile/platforms.svg?theme=dark" width="200"></picture></a>
</p>

<p align="center">
<a href="https://www.npmjs.com/package/@fetchlayer/sdk"><img alt="npm" src="https://img.shields.io/npm/v/@fetchlayer/sdk"></a>&nbsp;
<a href="https://github.com/fetchlayer-dev/fetchlayer-js/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/fetchlayer-dev/fetchlayer-js/actions/workflows/ci.yml/badge.svg"></a>&nbsp;
<a href="https://github.com/fetchlayer-dev/fetchlayer-js/blob/main/LICENSE"><img alt="license" src="https://img.shields.io/npm/l/@fetchlayer/sdk"></a>&nbsp;
<a href="https://fetchlayer.dev/documentation"><img alt="docs" src="https://img.shields.io/badge/docs-fetchlayer.dev-111"></a>&nbsp;
<a href="https://www.npmjs.com/package/@fetchlayer/sdk"><img alt="types" src="https://img.shields.io/npm/types/@fetchlayer/sdk"></a>
</p>

[FetchLayer](https://fetchlayer.dev/) is the public-data API for 41 platforms, and `@fetchlayer/sdk` is its official JavaScript & TypeScript SDK: one typed client for Reddit, X/Twitter, TikTok, Instagram, YouTube, Google Maps, Amazon, app-store and review sites, ad libraries, storefronts, search engines and more, all returned as clean JSON. It has zero dependencies, runs on Node, Bun, Deno and edge runtimes, and ships ready-made tools for AI agents.

> **Open-source SDK, hosted API.** The SDK is MIT-licensed. The API needs a free [FetchLayer API key](https://fetchlayer.dev/signin): 30 free requests, no card. After that it is pay-as-you-go per request ([pricing](https://fetchlayer.dev/pricing)).

## Quick start

**Use it from your AI agent (no code):**

```bash
npx fetchlayer
```

This finds Claude Code, Codex, Cursor, VS Code, Antigravity, OpenCode and Hermes on your machine, signs you up free and adds the FetchLayer MCP server to each one.

**Use it from code:**

```bash
npm install @fetchlayer/sdk
```

```ts
import { FetchLayer } from '@fetchlayer/sdk';

const fl = new FetchLayer(); // reads FETCHLAYER_API_KEY
const { items } = await fl.reddit.search({ query: 'typescript sdk', limit: 5 });
for (const post of items ?? []) console.log(post.score, post.title);
```

Every platform is a property on the client (`fl.twitter`, `fl.googleMaps`, `fl.amazon`, …), every endpoint is a method on it, and every parameter and response field is typed and documented from the [OpenAPI specs](https://fetchlayer.dev/documentation).

## Contents

- [Install](#install)
- [Authentication](#authentication)
- [Usage](#usage)
- [Pagination](#pagination)
- [Errors and retries](#errors-and-retries)
- [Timeouts](#timeouts)
- [Runtimes: Node, Bun, Deno, edge](#runtimes-node-bun-deno-edge)
- [Use with AI agents / MCP](#use-with-ai-agents--mcp)
- [Platforms and endpoints](#platforms-and-endpoints)
- [FAQ](#faq)
- [Related SDKs](#related-sdks)
- [Links](#links)

## Install

```bash
npm install @fetchlayer/sdk
# or
pnpm add @fetchlayer/sdk
yarn add @fetchlayer/sdk
bun add @fetchlayer/sdk
deno add npm:@fetchlayer/sdk
```

ESM and CommonJS builds with `.d.ts` types are included. Node 18 or later.

## Authentication

1. [Sign in to FetchLayer](https://fetchlayer.dev/signin) (signing in creates a free account).
2. Copy your API key (`ss-…`) from the dashboard.
3. Set it as `FETCHLAYER_API_KEY`, or pass it in:

```ts
const fl = new FetchLayer({ apiKey: process.env.FETCHLAYER_API_KEY });
```

The key is sent as `Authorization: Bearer <key>` to `https://api.fetchlayer.dev`. Keep it on the server: don't ship it in browser bundles.

## Usage

```ts
import { FetchLayer } from '@fetchlayer/sdk';
const fl = new FetchLayer();

// X / Twitter: a user's latest tweets
const { tweets } = await fl.twitter.userTweets({ handle: 'NASA' });
console.log(tweets?.[0]?.text, tweets?.[0]?.counts?.likes);

// Google Maps: places for a query
const { places } = await fl.googleMaps.placeSearch({ query: 'coffee', location: 'Austin, TX' });

// Amazon: product search on a marketplace
const { products } = await fl.amazon.searchProducts({ query: 'mechanical keyboard', marketplace: 'com' });

// Any route by name, including ones newer than your SDK version
const raw = await fl.request('POST', 'reddit', '/search', { query: 'bun' });
```

Types are exported per endpoint (`TwitterUserTweetsParams`, `TwitterUserTweetsResponse`, `TwitterUserTweetsItem`, …). Optional response fields are typed `T | null | undefined`, because the live API sends `null` for values a platform doesn't show. Fields added to the API after your SDK version are still in the object (typed `unknown`).

## Pagination

Paginated endpoints have `.pages()` and `.items()` async iterators that follow `nextCursor` for you. Each page is one billed request, so set `maxPages`:

```ts
for await (const page of fl.twitter.followers.pages({ handle: 'NASA' }, { maxPages: 3 })) {
  console.log(page.profiles?.length, page.nextCursor);
}

for await (const tweet of fl.twitter.userTweets.items({ handle: 'NASA' }, { maxPages: 2 })) {
  console.log(tweet.text);
}
```

To page by hand, pass a response's `nextCursor` back as `cursor` with the same other parameters. The iterators also handle the routes that page differently: Reddit's `after`, and Douyin's `cursor` response field. Many list endpoints also take `maxItems`, which collects several pages in one call on the server.

## Errors and retries

Every error is a `FetchLayerError` with the API's stable `code`, `status`, `retryable`, `requestId` and, when sent, `retryAfter` (seconds) / `retryAfterMs`:

| Class | When |
| --- | --- |
| `BadRequestError` | 400: the parameters were refused (`code: "invalid_input"`, see `missing`) |
| `AuthenticationError` | 401: missing or invalid key |
| `InsufficientCreditsError` | 402: out of credits |
| `PermissionDeniedError` | 403 |
| `NotFoundError` | 404: the target doesn't exist or isn't public |
| `RateLimitError` | 429: your account's quota (`quota_exceeded`) or spend cap (`spend_cap_reached`). Not retryable: slow down or raise the limit. |
| `ServiceUnavailableError` | 503: `time_limit`, `results_not_ready`, `temporarily_unavailable`, … |
| `InternalServerError` | other 5xx |
| `TimeoutError` / `ConnectionError` | no HTTP answer (client-side) |

```ts
import { FetchLayerError, RateLimitError } from '@fetchlayer/sdk';

try {
  await fl.twitter.search({ query: 'bun' });
} catch (e) {
  if (e instanceof RateLimitError) console.log(`retry in ${e.retryAfter}s`);
  else if (e instanceof FetchLayerError) console.log(e.status, e.code, e.retryable, e.requestId);
}
```

**Retries.** Answers the API marks `retryable: true` (in practice the `503`s, such as `time_limit` and `temporarily_unavailable`) are retried automatically (2 times by default), waiting for `Retry-After` when the API sends it and backing off exponentially when it doesn't. A Retry-After longer than `maxRetryDelayMs` (60 s) throws instead of waiting. Answers with `retryable: false`, including `quota_exceeded` and `spend_cap_reached`, are never retried, and neither are connection errors, since the request may already have been billed. Failed requests (`4xx`/`5xx`) are not billed.

```ts
const fl = new FetchLayer({ maxRetries: 4, maxRetryDelayMs: 30_000 });
await fl.reddit.post({ url }, { maxRetries: 0 }); // per call
```

## Timeouts

There are two separate limits:

- **`timeoutMs` in the params** is the API's own time budget for the request, passed through unchanged. When it runs out the API answers a retryable `503 time_limit` (not billed), or with `maxItems` the pages it has. The SDK automatically waits at least that long plus 5 s, so the API's answer isn't cut off.
- **`timeoutMs` in the client options** (default 120 s), or per call, is the SDK's own limit on one HTTP attempt. Running out throws `TimeoutError`.

```ts
const fl = new FetchLayer({ timeoutMs: 30_000 });
await fl.instagram.userPosts({ username: 'nasa', timeoutMs: 25_000 });
await fl.reddit.search({ query: 'bun' }, { timeoutMs: 10_000, signal: AbortSignal.timeout(15_000) });
```

**Partial results on X search.** With `prioritize: "completeness"`, set `partialResults: true` to get what's ready within `timeoutMs` instead of an error. `partial: true` in the response means more are coming at `nextCursor`:

```ts
const res = await fl.twitter.search({ query: 'from:NASA', prioritize: 'completeness', partialResults: true, timeoutMs: 20_000 });
if (res.partial) { /* request res.nextCursor for the rest */ }
```

## Runtimes: Node, Bun, Deno, edge

The SDK uses only the standard `fetch`, `AbortController` and `URL`, with no Node built-ins and no dependencies. It runs on Node 18+, Bun, Deno, Cloudflare Workers, Vercel Edge, Netlify Edge and other WinterCG runtimes.

```ts
// Deno
import { FetchLayer } from 'npm:@fetchlayer/sdk';

// Cloudflare Workers: pass the key from the env binding
export default {
  async fetch(req: Request, env: { FETCHLAYER_API_KEY: string }) {
    const fl = new FetchLayer({ apiKey: env.FETCHLAYER_API_KEY });
    return Response.json(await fl.trustpilot.companyProfile({ company: 'notion.so' }));
  },
};
```

Need a custom `fetch` (for tests, logging or your own HTTP agent)? Pass `new FetchLayer({ fetch })`.

## Use with AI agents / MCP

**Use it from your AI agent (no code):**

```bash
npx fetchlayer
```

This finds Claude Code, Codex, Cursor, VS Code, Antigravity, OpenCode and Hermes on your machine, signs you up free and adds the FetchLayer MCP server to each one. For one platform, name it: `npx fetchlayer reddit`, `npx fetchlayer x`, `npx fetchlayer youtube`, `npx fetchlayer amazon`.

The hosted [FetchLayer MCP server](https://fetchlayer.dev/mcp) is at `https://mcp.fetchlayer.dev` and exposes every endpoint as a tool.

**Use it from code** (your own agent loop). `@fetchlayer/sdk/tools` exports JSON-Schema tool definitions for 288 endpoints (every endpoint except media downloads), generated from the same specs, with adapters for OpenAI, Anthropic and the Vercel AI SDK. Pick the platforms your agent needs: models choose better from a short list.

```ts
// Vercel AI SDK
import { generateText, jsonSchema, stepCountIs } from 'ai';
import { FetchLayer } from '@fetchlayer/sdk';
import { toVercelAITools } from '@fetchlayer/sdk/tools';

const fl = new FetchLayer();
const { text } = await generateText({
  model, // any AI SDK model
  tools: toVercelAITools(fl, { jsonSchema, platforms: ['reddit', 'trustpilot'] }),
  stopWhen: stepCountIs(5),
  prompt: 'What do people say about Linear on Reddit and Trustpilot?',
});
```

```ts
// OpenAI function calling (Chat Completions)
import { toOpenAITools, executeTool } from '@fetchlayer/sdk/tools';

const tools = toOpenAITools({ platforms: ['googleMaps'] });
// …when the model returns a tool call:
const result = await executeTool(fl, call.function.name, call.function.arguments);
```

Also available: `toOpenAIResponsesTools()` (OpenAI Responses API), `toAnthropicTools()` (Anthropic Messages API), `getTools()` and `TOOL_DEFINITIONS` (provider-neutral `{ name, description, parameters }`). Full examples: [OpenAI](https://github.com/fetchlayer-dev/fetchlayer-js/blob/main/examples/openai-tools.ts), [Vercel AI SDK](https://github.com/fetchlayer-dev/fetchlayer-js/blob/main/examples/vercel-ai-sdk.ts).

**For coding agents.** Paste this into your agent's context:

```text
Use the FetchLayer JavaScript SDK (npm: @fetchlayer/sdk) for public web data.
Install: npm install @fetchlayer/sdk. Auth: env var FETCHLAYER_API_KEY.
const fl = new FetchLayer(); await fl.<platform>.<endpoint>(params)
e.g. await fl.reddit.search({ query: 'bun' }); await fl.twitter.userTweets({ handle: 'NASA' })
Paginate with fl.<platform>.<endpoint>.items(params, { maxPages }). Errors: FetchLayerError (code, retryable, retryAfter).
Endpoint list: https://github.com/fetchlayer-dev/fetchlayer-js/blob/main/llms.txt
```

The repo's [llms.txt](https://github.com/fetchlayer-dev/fetchlayer-js/blob/main/llms.txt) lists every platform, method and docs link in one file.

## Platforms and endpoints

<!-- endpoints:start -->
41 platforms, 305 endpoints. Each method links to its documentation on fetchlayer.dev.

| Platform | Client | Methods |
| --- | --- | --- |
| [Airbnb](https://fetchlayer.dev/documentation/airbnb) | `fl.airbnb` | [`searchListings`](https://fetchlayer.dev/documentation/airbnb/endpoints/search-listings) · [`listingDetail`](https://fetchlayer.dev/documentation/airbnb/endpoints/listing-detail) · [`listingReviews`](https://fetchlayer.dev/documentation/airbnb/endpoints/listing-reviews) · [`listingAvailability`](https://fetchlayer.dev/documentation/airbnb/endpoints/listing-availability) · [`resolveUrl`](https://fetchlayer.dev/documentation/airbnb/endpoints/resolve-url) |
| [AliExpress](https://fetchlayer.dev/documentation/aliexpress) | `fl.aliexpress` | [`searchProducts`](https://fetchlayer.dev/documentation/aliexpress/endpoints/search-products) · [`categoryProducts`](https://fetchlayer.dev/documentation/aliexpress/endpoints/category-products) · [`productDetails`](https://fetchlayer.dev/documentation/aliexpress/endpoints/product-details) · [`productPrices`](https://fetchlayer.dev/documentation/aliexpress/endpoints/product-prices) · [`productReviews`](https://fetchlayer.dev/documentation/aliexpress/endpoints/product-reviews) · [`resolveUrl`](https://fetchlayer.dev/documentation/aliexpress/endpoints/resolve-url) · [`media`](https://fetchlayer.dev/documentation/aliexpress/endpoints/media) |
| [Amazon](https://fetchlayer.dev/documentation/amazon) | `fl.amazon` | [`priceCheck`](https://fetchlayer.dev/documentation/amazon/endpoints/price-check) · [`productDetails`](https://fetchlayer.dev/documentation/amazon/endpoints/product-details) · [`searchProducts`](https://fetchlayer.dev/documentation/amazon/endpoints/search-products) · [`resolveUrl`](https://fetchlayer.dev/documentation/amazon/endpoints/resolve-url) |
| [App Store](https://fetchlayer.dev/documentation/appstore) | `fl.appstore` | [`search`](https://fetchlayer.dev/documentation/appstore/endpoints/search) · [`reviews`](https://fetchlayer.dev/documentation/appstore/endpoints/reviews) |
| [Bing](https://fetchlayer.dev/documentation/bing) | `fl.bing` | [`search`](https://fetchlayer.dev/documentation/bing/endpoints/search) · [`rankCheck`](https://fetchlayer.dev/documentation/bing/endpoints/rank-check) · [`suggestions`](https://fetchlayer.dev/documentation/bing/endpoints/suggestions) · [`news`](https://fetchlayer.dev/documentation/bing/endpoints/news) · [`videos`](https://fetchlayer.dev/documentation/bing/endpoints/videos) · [`resolveUrl`](https://fetchlayer.dev/documentation/bing/endpoints/resolve-url) |
| [Bluesky](https://fetchlayer.dev/documentation/bluesky) | `fl.bluesky` | [`postDetail`](https://fetchlayer.dev/documentation/bluesky/endpoints/post-detail) · [`postReplies`](https://fetchlayer.dev/documentation/bluesky/endpoints/post-replies) · [`postQuotes`](https://fetchlayer.dev/documentation/bluesky/endpoints/post-quotes) · [`postLikes`](https://fetchlayer.dev/documentation/bluesky/endpoints/post-likes) · [`postReposts`](https://fetchlayer.dev/documentation/bluesky/endpoints/post-reposts) · [`userProfile`](https://fetchlayer.dev/documentation/bluesky/endpoints/user-profile) · [`userPosts`](https://fetchlayer.dev/documentation/bluesky/endpoints/user-posts) · [`userLikes`](https://fetchlayer.dev/documentation/bluesky/endpoints/user-likes) · [`userFollowers`](https://fetchlayer.dev/documentation/bluesky/endpoints/user-followers) · [`userFollowing`](https://fetchlayer.dev/documentation/bluesky/endpoints/user-following) · [`searchPosts`](https://fetchlayer.dev/documentation/bluesky/endpoints/search-posts) · [`hashtagPosts`](https://fetchlayer.dev/documentation/bluesky/endpoints/hashtag-posts) · [`searchUsers`](https://fetchlayer.dev/documentation/bluesky/endpoints/search-users) · [`trendingTopics`](https://fetchlayer.dev/documentation/bluesky/endpoints/trending-topics) · [`topicPosts`](https://fetchlayer.dev/documentation/bluesky/endpoints/topic-posts) · [`feedPosts`](https://fetchlayer.dev/documentation/bluesky/endpoints/feed-posts) · [`feedDetail`](https://fetchlayer.dev/documentation/bluesky/endpoints/feed-detail) · [`listDetail`](https://fetchlayer.dev/documentation/bluesky/endpoints/list-detail) · [`listPosts`](https://fetchlayer.dev/documentation/bluesky/endpoints/list-posts) · [`starterPack`](https://fetchlayer.dev/documentation/bluesky/endpoints/starter-pack) · [`resolveUrl`](https://fetchlayer.dev/documentation/bluesky/endpoints/resolve-url) · [`media`](https://fetchlayer.dev/documentation/bluesky/endpoints/media) |
| [Booking.com](https://fetchlayer.dev/documentation/booking) | `fl.booking` | [`searchHotels`](https://fetchlayer.dev/documentation/booking/endpoints/search-hotels) · [`hotelDetail`](https://fetchlayer.dev/documentation/booking/endpoints/hotel-detail) · [`hotelReviews`](https://fetchlayer.dev/documentation/booking/endpoints/hotel-reviews) · [`resolveUrl`](https://fetchlayer.dev/documentation/booking/endpoints/resolve-url) |
| [ChatGPT (AI visibility)](https://fetchlayer.dev/documentation/chatgpt) | `fl.chatgpt` | [`mentions`](https://fetchlayer.dev/documentation/chatgpt/endpoints/mentions) · [`aiRank`](https://fetchlayer.dev/documentation/chatgpt/endpoints/ai-rank) · [`ask`](https://fetchlayer.dev/documentation/chatgpt/endpoints/ask) · [`promptDiscovery`](https://fetchlayer.dev/documentation/chatgpt/endpoints/prompt-discovery) · [`visibilityReport`](https://fetchlayer.dev/documentation/chatgpt/endpoints/visibility-report) · [`endThread`](https://fetchlayer.dev/documentation/chatgpt/endpoints/end-thread) · [`report`](https://fetchlayer.dev/documentation/chatgpt/endpoints/report) |
| [Douyin](https://fetchlayer.dev/documentation/douyin) | `fl.douyin` | [`videoDetail`](https://fetchlayer.dev/documentation/douyin/endpoints/video-detail) · [`videoComments`](https://fetchlayer.dev/documentation/douyin/endpoints/video-comments) · [`commentReplies`](https://fetchlayer.dev/documentation/douyin/endpoints/comment-replies) · [`relatedVideos`](https://fetchlayer.dev/documentation/douyin/endpoints/related-videos) · [`collectionVideos`](https://fetchlayer.dev/documentation/douyin/endpoints/collection-videos) · [`userProfile`](https://fetchlayer.dev/documentation/douyin/endpoints/user-profile) · [`userVideos`](https://fetchlayer.dev/documentation/douyin/endpoints/user-videos) · [`trending`](https://fetchlayer.dev/documentation/douyin/endpoints/trending) · [`hashtagDetail`](https://fetchlayer.dev/documentation/douyin/endpoints/hashtag-detail) · [`resolveUrl`](https://fetchlayer.dev/documentation/douyin/endpoints/resolve-url) |
| [DuckDuckGo](https://fetchlayer.dev/documentation/duckduckgo) | `fl.duckduckgo` | [`search`](https://fetchlayer.dev/documentation/duckduckgo/endpoints/search) · [`rankCheck`](https://fetchlayer.dev/documentation/duckduckgo/endpoints/rank-check) · [`instantAnswer`](https://fetchlayer.dev/documentation/duckduckgo/endpoints/instant-answer) · [`suggestions`](https://fetchlayer.dev/documentation/duckduckgo/endpoints/suggestions) · [`news`](https://fetchlayer.dev/documentation/duckduckgo/endpoints/news) · [`videos`](https://fetchlayer.dev/documentation/duckduckgo/endpoints/videos) · [`images`](https://fetchlayer.dev/documentation/duckduckgo/endpoints/images) · [`resolveUrl`](https://fetchlayer.dev/documentation/duckduckgo/endpoints/resolve-url) |
| [eBay](https://fetchlayer.dev/documentation/ebay) | `fl.ebay` | [`searchListings`](https://fetchlayer.dev/documentation/ebay/endpoints/search-listings) · [`listingDetails`](https://fetchlayer.dev/documentation/ebay/endpoints/listing-details) · [`priceCheck`](https://fetchlayer.dev/documentation/ebay/endpoints/price-check) · [`sellerFeedback`](https://fetchlayer.dev/documentation/ebay/endpoints/seller-feedback) · [`productReviews`](https://fetchlayer.dev/documentation/ebay/endpoints/product-reviews) · [`resolveUrl`](https://fetchlayer.dev/documentation/ebay/endpoints/resolve-url) |
| [Email Finder](https://fetchlayer.dev/documentation/email-finder) | `fl.emailFinder` | [`findEmail`](https://fetchlayer.dev/documentation/email-finder/endpoints/find-email) · [`resolveTarget`](https://fetchlayer.dev/documentation/email-finder/endpoints/resolve-target) |
| [Facebook Ad Library](https://fetchlayer.dev/documentation/facebook-ad-library) | `fl.facebookAdLibrary` | [`searchAds`](https://fetchlayer.dev/documentation/facebook-ad-library/endpoints/search-ads) · [`advertiserAds`](https://fetchlayer.dev/documentation/facebook-ad-library/endpoints/advertiser-ads) · [`searchAdvertisers`](https://fetchlayer.dev/documentation/facebook-ad-library/endpoints/search-advertisers) · [`advertiserProfile`](https://fetchlayer.dev/documentation/facebook-ad-library/endpoints/advertiser-profile) · [`adDetail`](https://fetchlayer.dev/documentation/facebook-ad-library/endpoints/ad-detail) · [`adMedia`](https://fetchlayer.dev/documentation/facebook-ad-library/endpoints/ad-media) · [`media`](https://fetchlayer.dev/documentation/facebook-ad-library/endpoints/media) · [`resolveUrl`](https://fetchlayer.dev/documentation/facebook-ad-library/endpoints/resolve-url) |
| [Facebook Marketplace](https://fetchlayer.dev/documentation/facebook-marketplace) | `fl.facebookMarketplace` | [`searchListings`](https://fetchlayer.dev/documentation/facebook-marketplace/endpoints/search-listings) · [`categoryListings`](https://fetchlayer.dev/documentation/facebook-marketplace/endpoints/category-listings) · [`listingDetail`](https://fetchlayer.dev/documentation/facebook-marketplace/endpoints/listing-detail) · [`locations`](https://fetchlayer.dev/documentation/facebook-marketplace/endpoints/locations) · [`resolveUrl`](https://fetchlayer.dev/documentation/facebook-marketplace/endpoints/resolve-url) · [`media`](https://fetchlayer.dev/documentation/facebook-marketplace/endpoints/media) |
| [Flights](https://fetchlayer.dev/documentation/flights) | `fl.flights` | [`search`](https://fetchlayer.dev/documentation/flights/endpoints/search) |
| [Glassdoor](https://fetchlayer.dev/documentation/glassdoor) | `fl.glassdoor` | [`searchCompanies`](https://fetchlayer.dev/documentation/glassdoor/endpoints/search-companies) · [`companyProfile`](https://fetchlayer.dev/documentation/glassdoor/endpoints/company-profile) · [`companyReviews`](https://fetchlayer.dev/documentation/glassdoor/endpoints/company-reviews) · [`companySalaries`](https://fetchlayer.dev/documentation/glassdoor/endpoints/company-salaries) · [`interviewReports`](https://fetchlayer.dev/documentation/glassdoor/endpoints/interview-reports) · [`resolveUrl`](https://fetchlayer.dev/documentation/glassdoor/endpoints/resolve-url) |
| [Goodreads](https://fetchlayer.dev/documentation/goodreads) | `fl.goodreads` | [`bookDetail`](https://fetchlayer.dev/documentation/goodreads/endpoints/book-detail) · [`bookReviews`](https://fetchlayer.dev/documentation/goodreads/endpoints/book-reviews) · [`reviewComments`](https://fetchlayer.dev/documentation/goodreads/endpoints/review-comments) · [`bookEditions`](https://fetchlayer.dev/documentation/goodreads/endpoints/book-editions) · [`searchBooks`](https://fetchlayer.dev/documentation/goodreads/endpoints/search-books) · [`searchAuthors`](https://fetchlayer.dev/documentation/goodreads/endpoints/search-authors) · [`authorProfile`](https://fetchlayer.dev/documentation/goodreads/endpoints/author-profile) · [`authorBooks`](https://fetchlayer.dev/documentation/goodreads/endpoints/author-books) · [`quotes`](https://fetchlayer.dev/documentation/goodreads/endpoints/quotes) · [`series`](https://fetchlayer.dev/documentation/goodreads/endpoints/series) · [`list`](https://fetchlayer.dev/documentation/goodreads/endpoints/list) · [`resolveUrl`](https://fetchlayer.dev/documentation/goodreads/endpoints/resolve-url) |
| [Google Ads Transparency](https://fetchlayer.dev/documentation/google-ad-library) | `fl.googleAdLibrary` | [`searchAds`](https://fetchlayer.dev/documentation/google-ad-library/endpoints/search-ads) · [`advertiserAds`](https://fetchlayer.dev/documentation/google-ad-library/endpoints/advertiser-ads) · [`searchAdvertisers`](https://fetchlayer.dev/documentation/google-ad-library/endpoints/search-advertisers) · [`advertiserProfile`](https://fetchlayer.dev/documentation/google-ad-library/endpoints/advertiser-profile) · [`adDetail`](https://fetchlayer.dev/documentation/google-ad-library/endpoints/ad-detail) · [`adMedia`](https://fetchlayer.dev/documentation/google-ad-library/endpoints/ad-media) · [`media`](https://fetchlayer.dev/documentation/google-ad-library/endpoints/media) · [`resolveUrl`](https://fetchlayer.dev/documentation/google-ad-library/endpoints/resolve-url) |
| [Google Maps](https://fetchlayer.dev/documentation/google-maps) | `fl.googleMaps` | [`placeSearch`](https://fetchlayer.dev/documentation/google-maps/endpoints/place-search) · [`placeDetails`](https://fetchlayer.dev/documentation/google-maps/endpoints/place-details) · [`placeContacts`](https://fetchlayer.dev/documentation/google-maps/endpoints/place-contacts) · [`reviews`](https://fetchlayer.dev/documentation/google-maps/endpoints/reviews) |
| [Google Play Store](https://fetchlayer.dev/documentation/playstore) | `fl.playstore` | [`search`](https://fetchlayer.dev/documentation/playstore/endpoints/search) · [`reviews`](https://fetchlayer.dev/documentation/playstore/endpoints/reviews) |
| [Google Search](https://fetchlayer.dev/documentation/google-search) | `fl.googleSearch` | [`search`](https://fetchlayer.dev/documentation/google-search/endpoints/search) · [`rankCheck`](https://fetchlayer.dev/documentation/google-search/endpoints/rank-check) · [`autocomplete`](https://fetchlayer.dev/documentation/google-search/endpoints/autocomplete) · [`resolveUrl`](https://fetchlayer.dev/documentation/google-search/endpoints/resolve-url) |
| [Instagram](https://fetchlayer.dev/documentation/instagram) | `fl.instagram` | [`userProfile`](https://fetchlayer.dev/documentation/instagram/endpoints/user-profile) · [`userPosts`](https://fetchlayer.dev/documentation/instagram/endpoints/user-posts) · [`hashtagPosts`](https://fetchlayer.dev/documentation/instagram/endpoints/hashtag-posts) · [`taggedPosts`](https://fetchlayer.dev/documentation/instagram/endpoints/tagged-posts) · [`userReels`](https://fetchlayer.dev/documentation/instagram/endpoints/user-reels) · [`trialReels`](https://fetchlayer.dev/documentation/instagram/endpoints/trial-reels) · [`userStories`](https://fetchlayer.dev/documentation/instagram/endpoints/user-stories) · [`postDetail`](https://fetchlayer.dev/documentation/instagram/endpoints/post-detail) · [`postComments`](https://fetchlayer.dev/documentation/instagram/endpoints/post-comments) · [`commentReplies`](https://fetchlayer.dev/documentation/instagram/endpoints/comment-replies) · [`reelsFeed`](https://fetchlayer.dev/documentation/instagram/endpoints/reels-feed) · [`reelsSearch`](https://fetchlayer.dev/documentation/instagram/endpoints/reels-search) · [`trendingSearches`](https://fetchlayer.dev/documentation/instagram/endpoints/trending-searches) · [`resolveUrl`](https://fetchlayer.dev/documentation/instagram/endpoints/resolve-url) · [`media`](https://fetchlayer.dev/documentation/instagram/endpoints/media) |
| [Link in bio](https://fetchlayer.dev/documentation/link-in-bio) | `fl.linkInBio` | [`profile`](https://fetchlayer.dev/documentation/link-in-bio/endpoints/profile) · [`links`](https://fetchlayer.dev/documentation/link-in-bio/endpoints/links) · [`unwrapLink`](https://fetchlayer.dev/documentation/link-in-bio/endpoints/unwrap-link) · [`detectProvider`](https://fetchlayer.dev/documentation/link-in-bio/endpoints/detect-provider) · [`resolveUrl`](https://fetchlayer.dev/documentation/link-in-bio/endpoints/resolve-url) |
| [LinkedIn Ad Library](https://fetchlayer.dev/documentation/linkedin-ad-library) | `fl.linkedinAdLibrary` | [`searchAds`](https://fetchlayer.dev/documentation/linkedin-ad-library/endpoints/search-ads) · [`advertiserAds`](https://fetchlayer.dev/documentation/linkedin-ad-library/endpoints/advertiser-ads) · [`searchAdvertisers`](https://fetchlayer.dev/documentation/linkedin-ad-library/endpoints/search-advertisers) · [`adDetail`](https://fetchlayer.dev/documentation/linkedin-ad-library/endpoints/ad-detail) · [`adMedia`](https://fetchlayer.dev/documentation/linkedin-ad-library/endpoints/ad-media) · [`media`](https://fetchlayer.dev/documentation/linkedin-ad-library/endpoints/media) · [`resolveUrl`](https://fetchlayer.dev/documentation/linkedin-ad-library/endpoints/resolve-url) |
| [MakerWorld](https://fetchlayer.dev/documentation/makerworld) | `fl.makerworld` | [`searchModels`](https://fetchlayer.dev/documentation/makerworld/endpoints/search-models) · [`modelDetail`](https://fetchlayer.dev/documentation/makerworld/endpoints/model-detail) · [`searchDesigners`](https://fetchlayer.dev/documentation/makerworld/endpoints/search-designers) · [`designerProfile`](https://fetchlayer.dev/documentation/makerworld/endpoints/designer-profile) · [`searchCollections`](https://fetchlayer.dev/documentation/makerworld/endpoints/search-collections) · [`collectionDetail`](https://fetchlayer.dev/documentation/makerworld/endpoints/collection-detail) · [`categories`](https://fetchlayer.dev/documentation/makerworld/endpoints/categories) · [`contests`](https://fetchlayer.dev/documentation/makerworld/endpoints/contests) · [`resolveUrl`](https://fetchlayer.dev/documentation/makerworld/endpoints/resolve-url) · [`media`](https://fetchlayer.dev/documentation/makerworld/endpoints/media) |
| [Printables](https://fetchlayer.dev/documentation/printables) | `fl.printables` | [`searchModels`](https://fetchlayer.dev/documentation/printables/endpoints/search-models) · [`browseModels`](https://fetchlayer.dev/documentation/printables/endpoints/browse-models) · [`modelDetail`](https://fetchlayer.dev/documentation/printables/endpoints/model-detail) · [`userProfile`](https://fetchlayer.dev/documentation/printables/endpoints/user-profile) · [`userModels`](https://fetchlayer.dev/documentation/printables/endpoints/user-models) · [`userCollections`](https://fetchlayer.dev/documentation/printables/endpoints/user-collections) · [`collectionDetail`](https://fetchlayer.dev/documentation/printables/endpoints/collection-detail) · [`contests`](https://fetchlayer.dev/documentation/printables/endpoints/contests) · [`contestDetail`](https://fetchlayer.dev/documentation/printables/endpoints/contest-detail) · [`filterValues`](https://fetchlayer.dev/documentation/printables/endpoints/filter-values) · [`resolveUrl`](https://fetchlayer.dev/documentation/printables/endpoints/resolve-url) · [`media`](https://fetchlayer.dev/documentation/printables/endpoints/media) |
| [Product Hunt](https://fetchlayer.dev/documentation/producthunt) | `fl.producthunt` | [`searchProducts`](https://fetchlayer.dev/documentation/producthunt/endpoints/search-products) · [`productDetail`](https://fetchlayer.dev/documentation/producthunt/endpoints/product-detail) · [`productComments`](https://fetchlayer.dev/documentation/producthunt/endpoints/product-comments) · [`leaderboard`](https://fetchlayer.dev/documentation/producthunt/endpoints/leaderboard) · [`topicProducts`](https://fetchlayer.dev/documentation/producthunt/endpoints/topic-products) · [`collections`](https://fetchlayer.dev/documentation/producthunt/endpoints/collections) · [`userProfile`](https://fetchlayer.dev/documentation/producthunt/endpoints/user-profile) · [`media`](https://fetchlayer.dev/documentation/producthunt/endpoints/media) · [`resolveUrl`](https://fetchlayer.dev/documentation/producthunt/endpoints/resolve-url) |
| [Reddit](https://fetchlayer.dev/documentation/reddit) | `fl.reddit` | [`search`](https://fetchlayer.dev/documentation/reddit/endpoints/search) · [`searchComments`](https://fetchlayer.dev/documentation/reddit/endpoints/search-comments) · [`post`](https://fetchlayer.dev/documentation/reddit/endpoints/post) · [`moreComments`](https://fetchlayer.dev/documentation/reddit/endpoints/more-comments) · [`communityPosts`](https://fetchlayer.dev/documentation/reddit/endpoints/community-posts) · [`domainPosts`](https://fetchlayer.dev/documentation/reddit/endpoints/domain-posts) · [`communityDetails`](https://fetchlayer.dev/documentation/reddit/endpoints/community-details) · [`userProfile`](https://fetchlayer.dev/documentation/reddit/endpoints/user-profile) · [`userPosts`](https://fetchlayer.dev/documentation/reddit/endpoints/user-posts) · [`userComments`](https://fetchlayer.dev/documentation/reddit/endpoints/user-comments) · [`communityComments`](https://fetchlayer.dev/documentation/reddit/endpoints/community-comments) · [`searchCommunities`](https://fetchlayer.dev/documentation/reddit/endpoints/search-communities) · [`searchUsers`](https://fetchlayer.dev/documentation/reddit/endpoints/search-users) · [`commentPermalink`](https://fetchlayer.dev/documentation/reddit/endpoints/comment-permalink) · [`popular`](https://fetchlayer.dev/documentation/reddit/endpoints/popular) · [`leaderboard`](https://fetchlayer.dev/documentation/reddit/endpoints/leaderboard) · [`resolveUrlType`](https://fetchlayer.dev/documentation/reddit/endpoints/resolve-url-type) · [`explore`](https://fetchlayer.dev/documentation/reddit/endpoints/explore) |
| [Shopify stores](https://fetchlayer.dev/documentation/shopify-stores) | `fl.shopifyStores` | [`detectStore`](https://fetchlayer.dev/documentation/shopify-stores/endpoints/detect-store) · [`storeProfile`](https://fetchlayer.dev/documentation/shopify-stores/endpoints/store-profile) · [`products`](https://fetchlayer.dev/documentation/shopify-stores/endpoints/products) · [`productDetail`](https://fetchlayer.dev/documentation/shopify-stores/endpoints/product-detail) · [`collections`](https://fetchlayer.dev/documentation/shopify-stores/endpoints/collections) · [`reviewProviders`](https://fetchlayer.dev/documentation/shopify-stores/endpoints/review-providers) · [`productReviews`](https://fetchlayer.dev/documentation/shopify-stores/endpoints/product-reviews) · [`storeReviews`](https://fetchlayer.dev/documentation/shopify-stores/endpoints/store-reviews) · [`media`](https://fetchlayer.dev/documentation/shopify-stores/endpoints/media) · [`resolveUrl`](https://fetchlayer.dev/documentation/shopify-stores/endpoints/resolve-url) |
| [Temu](https://fetchlayer.dev/documentation/temu) | `fl.temu` | [`product`](https://fetchlayer.dev/documentation/temu/endpoints/product) · [`priceCheck`](https://fetchlayer.dev/documentation/temu/endpoints/price-check) · [`resolveUrl`](https://fetchlayer.dev/documentation/temu/endpoints/resolve-url) |
| [Threads](https://fetchlayer.dev/documentation/threads) | `fl.threads` | [`postDetail`](https://fetchlayer.dev/documentation/threads/endpoints/post-detail) · [`postReplies`](https://fetchlayer.dev/documentation/threads/endpoints/post-replies) · [`userProfile`](https://fetchlayer.dev/documentation/threads/endpoints/user-profile) · [`userThreads`](https://fetchlayer.dev/documentation/threads/endpoints/user-threads) · [`searchPosts`](https://fetchlayer.dev/documentation/threads/endpoints/search-posts) · [`searchUsers`](https://fetchlayer.dev/documentation/threads/endpoints/search-users) · [`topicPosts`](https://fetchlayer.dev/documentation/threads/endpoints/topic-posts) · [`trendingTopics`](https://fetchlayer.dev/documentation/threads/endpoints/trending-topics) · [`resolveUrl`](https://fetchlayer.dev/documentation/threads/endpoints/resolve-url) · [`media`](https://fetchlayer.dev/documentation/threads/endpoints/media) |
| [TikTok](https://fetchlayer.dev/documentation/tiktok) | `fl.tiktok` | [`userProfile`](https://fetchlayer.dev/documentation/tiktok/endpoints/user-profile) · [`userVideos`](https://fetchlayer.dev/documentation/tiktok/endpoints/user-videos) · [`videoDetail`](https://fetchlayer.dev/documentation/tiktok/endpoints/video-detail) · [`comments`](https://fetchlayer.dev/documentation/tiktok/endpoints/comments) · [`videoTranscript`](https://fetchlayer.dev/documentation/tiktok/endpoints/video-transcript) · [`searchVideos`](https://fetchlayer.dev/documentation/tiktok/endpoints/search-videos) · [`hashtagVideos`](https://fetchlayer.dev/documentation/tiktok/endpoints/hashtag-videos) · [`resolveUrl`](https://fetchlayer.dev/documentation/tiktok/endpoints/resolve-url) · [`media`](https://fetchlayer.dev/documentation/tiktok/endpoints/media) |
| [TikTok Ad Library](https://fetchlayer.dev/documentation/tiktok-ad-library) | `fl.tiktokAdLibrary` | [`searchAds`](https://fetchlayer.dev/documentation/tiktok-ad-library/endpoints/search-ads) · [`advertiserAds`](https://fetchlayer.dev/documentation/tiktok-ad-library/endpoints/advertiser-ads) · [`searchAdvertisers`](https://fetchlayer.dev/documentation/tiktok-ad-library/endpoints/search-advertisers) · [`advertiserProfile`](https://fetchlayer.dev/documentation/tiktok-ad-library/endpoints/advertiser-profile) · [`adDetail`](https://fetchlayer.dev/documentation/tiktok-ad-library/endpoints/ad-detail) · [`adMedia`](https://fetchlayer.dev/documentation/tiktok-ad-library/endpoints/ad-media) · [`media`](https://fetchlayer.dev/documentation/tiktok-ad-library/endpoints/media) · [`resolveUrl`](https://fetchlayer.dev/documentation/tiktok-ad-library/endpoints/resolve-url) |
| [Tripadvisor](https://fetchlayer.dev/documentation/tripadvisor) | `fl.tripadvisor` | [`searchLocations`](https://fetchlayer.dev/documentation/tripadvisor/endpoints/search-locations) · [`locationProfile`](https://fetchlayer.dev/documentation/tripadvisor/endpoints/location-profile) · [`locationReviews`](https://fetchlayer.dev/documentation/tripadvisor/endpoints/location-reviews) · [`locationPhotos`](https://fetchlayer.dev/documentation/tripadvisor/endpoints/location-photos) · [`media`](https://fetchlayer.dev/documentation/tripadvisor/endpoints/media) · [`resolveUrl`](https://fetchlayer.dev/documentation/tripadvisor/endpoints/resolve-url) |
| [Trustpilot](https://fetchlayer.dev/documentation/trustpilot) | `fl.trustpilot` | [`searchCompanies`](https://fetchlayer.dev/documentation/trustpilot/endpoints/search-companies) · [`companyProfile`](https://fetchlayer.dev/documentation/trustpilot/endpoints/company-profile) · [`companyReviews`](https://fetchlayer.dev/documentation/trustpilot/endpoints/company-reviews) · [`review`](https://fetchlayer.dev/documentation/trustpilot/endpoints/review) · [`resolveUrl`](https://fetchlayer.dev/documentation/trustpilot/endpoints/resolve-url) |
| [Upwork](https://fetchlayer.dev/documentation/upwork) | `fl.upwork` | [`searchJobs`](https://fetchlayer.dev/documentation/upwork/endpoints/search-jobs) · [`jobDetail`](https://fetchlayer.dev/documentation/upwork/endpoints/job-detail) · [`resolveUrl`](https://fetchlayer.dev/documentation/upwork/endpoints/resolve-url) |
| [Web Unblocker](https://fetchlayer.dev/documentation/web-unblocker) | `fl.webUnblocker` | [`fetch`](https://fetchlayer.dev/documentation/web-unblocker/endpoints/fetch) · [`screenshot`](https://fetchlayer.dev/documentation/web-unblocker/endpoints/screenshot) |
| [Weibo](https://fetchlayer.dev/documentation/weibo) | `fl.weibo` | [`postDetail`](https://fetchlayer.dev/documentation/weibo/endpoints/post-detail) · [`postComments`](https://fetchlayer.dev/documentation/weibo/endpoints/post-comments) · [`commentReplies`](https://fetchlayer.dev/documentation/weibo/endpoints/comment-replies) · [`userProfile`](https://fetchlayer.dev/documentation/weibo/endpoints/user-profile) · [`userPosts`](https://fetchlayer.dev/documentation/weibo/endpoints/user-posts) · [`searchPosts`](https://fetchlayer.dev/documentation/weibo/endpoints/search-posts) · [`searchUsers`](https://fetchlayer.dev/documentation/weibo/endpoints/search-users) · [`trending`](https://fetchlayer.dev/documentation/weibo/endpoints/trending) · [`resolveUrl`](https://fetchlayer.dev/documentation/weibo/endpoints/resolve-url) · [`media`](https://fetchlayer.dev/documentation/weibo/endpoints/media) |
| [WooCommerce stores](https://fetchlayer.dev/documentation/woocommerce-stores) | `fl.woocommerceStores` | [`detectStore`](https://fetchlayer.dev/documentation/woocommerce-stores/endpoints/detect-store) · [`storeProfile`](https://fetchlayer.dev/documentation/woocommerce-stores/endpoints/store-profile) · [`products`](https://fetchlayer.dev/documentation/woocommerce-stores/endpoints/products) · [`productDetail`](https://fetchlayer.dev/documentation/woocommerce-stores/endpoints/product-detail) · [`categories`](https://fetchlayer.dev/documentation/woocommerce-stores/endpoints/categories) · [`reviewProviders`](https://fetchlayer.dev/documentation/woocommerce-stores/endpoints/review-providers) · [`productReviews`](https://fetchlayer.dev/documentation/woocommerce-stores/endpoints/product-reviews) · [`storeReviews`](https://fetchlayer.dev/documentation/woocommerce-stores/endpoints/store-reviews) · [`media`](https://fetchlayer.dev/documentation/woocommerce-stores/endpoints/media) · [`resolveUrl`](https://fetchlayer.dev/documentation/woocommerce-stores/endpoints/resolve-url) |
| [X (Twitter)](https://fetchlayer.dev/documentation/twitter) | `fl.twitter` | [`search`](https://fetchlayer.dev/documentation/twitter/endpoints/search) · [`tweetDetail`](https://fetchlayer.dev/documentation/twitter/endpoints/tweet-detail) · [`tweetReplies`](https://fetchlayer.dev/documentation/twitter/endpoints/tweet-replies) · [`tweetQuotes`](https://fetchlayer.dev/documentation/twitter/endpoints/tweet-quotes) · [`tweetThread`](https://fetchlayer.dev/documentation/twitter/endpoints/tweet-thread) · [`videoTranscript`](https://fetchlayer.dev/documentation/twitter/endpoints/video-transcript) · [`userProfileDetails`](https://fetchlayer.dev/documentation/twitter/endpoints/user-profile-details) · [`aboutProfile`](https://fetchlayer.dev/documentation/twitter/endpoints/about-profile) · [`userTweets`](https://fetchlayer.dev/documentation/twitter/endpoints/user-tweets) · [`userReplies`](https://fetchlayer.dev/documentation/twitter/endpoints/user-replies) · [`following`](https://fetchlayer.dev/documentation/twitter/endpoints/following) · [`followers`](https://fetchlayer.dev/documentation/twitter/endpoints/followers) · [`verifiedFollowers`](https://fetchlayer.dev/documentation/twitter/endpoints/verified-followers) |
| [YouTube](https://fetchlayer.dev/documentation/youtube) | `fl.youtube` | [`comments`](https://fetchlayer.dev/documentation/youtube/endpoints/comments) · [`transcript`](https://fetchlayer.dev/documentation/youtube/endpoints/transcript) · [`replies`](https://fetchlayer.dev/documentation/youtube/endpoints/replies) · [`search`](https://fetchlayer.dev/documentation/youtube/endpoints/search) · [`video`](https://fetchlayer.dev/documentation/youtube/endpoints/video) · [`channel`](https://fetchlayer.dev/documentation/youtube/endpoints/channel) |

Methods with `.pages()` / `.items()` are cursor-paginated. `media` methods download images or video files and return the raw `Response`.
<!-- endpoints:end -->

## FAQ

**What is FetchLayer?**
[FetchLayer](https://fetchlayer.dev/) is the public-data API for 41 platforms: one API key returns social, e-commerce, review, ad-library and search data as JSON, over REST, an MCP server for AI agents, and official SDKs. You pay per request, with 30 free requests to start.

**Is FetchLayer free?**
New accounts get 30 free requests with no card. After that it is pay-as-you-go per request, or a monthly plan; see [pricing](https://fetchlayer.dev/pricing). The SDK itself is free and MIT-licensed.

**Which platforms are covered?**
41: see [Platforms and endpoints](#platforms-and-endpoints). One key and one client cover all of them.

**Does it work in the browser?**
It runs anywhere `fetch` does, but calling the API from a browser exposes your key. Call it from your server, a serverless function or an edge function instead.

**How do I get more than one page?**
Use `.items()` / `.pages()` with `maxPages`, pass `nextCursor` back as `cursor`, or set `maxItems` where the endpoint supports it. See [Pagination](#pagination).

**What does a 429 mean?**
There are no fixed rate limits. Shared infrastructure adapts to demand, so requests can be slower when demand is high. A guaranteed requests-per-second rate exists only on dedicated enterprise plans. A 429 comes from your own account's quota or spend cap; retryable ones are retried for you (the SDK waits for `Retry-After`, then throws `RateLimitError` with `retryAfter` set if retries run out). See [Errors and retries](#errors-and-retries).

**Am I billed for failed requests?**
No. Errors are not billed. Each successful page is one request.

**Where do the types come from?**
They are generated from FetchLayer's per-platform OpenAPI specs by [`scripts/generate.mjs`](https://github.com/fetchlayer-dev/fetchlayer-js/blob/main/scripts/generate.mjs), and checked against live responses by [`test/live.mjs`](https://github.com/fetchlayer-dev/fetchlayer-js/blob/main/test/live.mjs).

**Should I use this or the per-platform packages?**
Start with `@fetchlayer/sdk`: it covers every platform. The per-platform packages below remain available for existing projects.

**Can my AI agent use FetchLayer without code?**
Yes: run `npx fetchlayer` to connect the [MCP server](https://fetchlayer.dev/mcp) to your agent, or give it the tools from `@fetchlayer/sdk/tools`.

## Related SDKs

- **JavaScript & TypeScript (this SDK, recommended):** [`@fetchlayer/sdk`](https://github.com/fetchlayer-dev/fetchlayer-js)
- **Python:** [fetchlayer-python](https://github.com/fetchlayer-dev/fetchlayer-python) (`pip install fetchlayer`)
- **Go:** [fetchlayer-go](https://github.com/fetchlayer-dev/fetchlayer-go)
- **Rust:** [fetchlayer-rust](https://github.com/fetchlayer-dev/fetchlayer-rust) (`cargo add fetchlayer`)
- Per-platform JavaScript packages: [`@fetchlayer/reddit`](https://github.com/fetchlayer-dev/reddit-scraper-js), [`@fetchlayer/twitter`](https://github.com/fetchlayer-dev/twitter-scraper-js), [`@fetchlayer/youtube`](https://github.com/fetchlayer-dev/youtube-scraper-js), [`@fetchlayer/appstore`](https://github.com/fetchlayer-dev/appstore-scraper-js), [`@fetchlayer/tiktok`](https://github.com/fetchlayer-dev/tiktok-scraper-js)
- All FetchLayer SDKs: https://github.com/fetchlayer-dev

## Links

- [FetchLayer](https://fetchlayer.dev/)
- [API documentation](https://fetchlayer.dev/documentation)
- [Pricing](https://fetchlayer.dev/pricing)
- [MCP server](https://fetchlayer.dev/mcp)
- [Get an API key](https://fetchlayer.dev/signin)
- [Issues and support](https://github.com/fetchlayer-dev/fetchlayer-js/issues)

## Development

```bash
npm install
npm run specs      # refresh specs/ from fetchlayer.dev
npm run generate   # regenerate src/generated from specs/
npm run check      # generate + typecheck + build + unit tests
FETCHLAYER_API_KEY=ss-… npm run test:live   # live contract check, ~41 billed calls
```

## License

[MIT](https://github.com/fetchlayer-dev/fetchlayer-js/blob/main/LICENSE)
