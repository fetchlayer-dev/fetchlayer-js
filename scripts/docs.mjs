#!/usr/bin/env node
// Writes the platform/endpoint table into README.md and the llms.txt index,
// from scripts/endpoints.json (produced by generate.mjs).
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const platforms = JSON.parse(await readFile(new URL('scripts/endpoints.json', root), 'utf8'));
const pkg = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
const opCount = platforms.reduce((n, p) => n + p.ops.length, 0);

const sorted = [...platforms].sort((a, b) => a.display.localeCompare(b.display, 'en'));

let table = `${platforms.length} platforms, ${opCount} endpoints. Each method links to its documentation on fetchlayer.dev.\n\n`;
table += '| Platform | Client | Methods |\n| --- | --- | --- |\n';
for (const p of sorted) {
  const methods = p.ops.map((o) => `[\`${o.opName}\`](${o.docs})`).join(' · ');
  table += `| [${p.display}](https://fetchlayer.dev/documentation/${p.id}) | \`fl.${p.prop}\` | ${methods} |\n`;
}
table += '\nMethods with `.pages()` / `.items()` are cursor-paginated. `media` methods download images or video files and return the raw `Response`.\n';

const readmeUrl = new URL('README.md', root);
const readme = await readFile(readmeUrl, 'utf8');
const next = readme.replace(/<!-- endpoints:start -->[\s\S]*<!-- endpoints:end -->/, `<!-- endpoints:start -->\n${table}<!-- endpoints:end -->`);
if (next === readme && !readme.includes(table)) throw new Error('README endpoint markers not found');
await writeFile(readmeUrl, next);

let llms = `# FetchLayer JavaScript & TypeScript SDK (@fetchlayer/sdk)

> Official, zero-dependency TypeScript client for FetchLayer (https://fetchlayer.dev/), the public-data API for ${platforms.length} platforms. ${opCount} endpoints, typed from the OpenAPI specs. Runs on Node 18+, Bun, Deno and edge runtimes.

Install: \`npm install @fetchlayer/sdk\`
Auth: set FETCHLAYER_API_KEY (get a key at https://fetchlayer.dev/signin; 30 free requests, no card). Sent as \`Authorization: Bearer <key>\` to https://api.fetchlayer.dev
No-code agent setup: \`npx fetchlayer\` connects the MCP server (https://mcp.fetchlayer.dev, docs https://fetchlayer.dev/mcp) to Claude Code, Codex, Cursor, VS Code and more.

\`\`\`ts
import { FetchLayer } from '@fetchlayer/sdk';
const fl = new FetchLayer(); // reads FETCHLAYER_API_KEY
const { items } = await fl.reddit.search({ query: 'typescript sdk', limit: 5 });
for await (const tweet of fl.twitter.userTweets.items({ handle: 'NASA' }, { maxPages: 2 })) console.log(tweet.text);
\`\`\`

- Call shape: \`await fl.<client>.<method>(params, { timeoutMs?, signal?, maxRetries? })\`
- Paginated methods also have \`.pages(params, { maxPages })\` and \`.items(params, { maxPages })\`; or pass \`nextCursor\` back as \`cursor\`.
- Errors: \`FetchLayerError\` subclasses (BadRequestError, AuthenticationError, InsufficientCreditsError, RateLimitError, ServiceUnavailableError, …) with \`status\`, \`code\`, \`retryable\`, \`requestId\`, \`retryAfter\`. Answers with retryable: true are retried automatically (quota_exceeded is not retryable).
- \`timeoutMs\` in params is the API's own time budget, passed through unchanged.
- AI tools: \`import { toOpenAITools, toAnthropicTools, toVercelAITools, executeTool } from '@fetchlayer/sdk/tools'\`. Tool names are \`<platform>_<endpoint>\` in snake_case, e.g. twitter_search.

## Docs

- [README](https://github.com/fetchlayer-dev/fetchlayer-js/blob/main/README.md)
- [API documentation](https://fetchlayer.dev/documentation)
- [Pricing](https://fetchlayer.dev/pricing)
- [npm package](https://www.npmjs.com/package/${pkg.name})

## Platforms
`;
for (const p of sorted) {
  llms += `\n### ${p.display}: \`fl.${p.prop}\`\n\nDocs: https://fetchlayer.dev/documentation/${p.id}\n\n`;
  for (const o of p.ops) {
    const extra = o.kind === 'paginated' ? ' (paginated)' : o.kind === 'media' ? ' (GET, returns a Response)' : '';
    llms += `- \`fl.${p.prop}.${o.opName}()\`${extra}: ${o.summary || o.path}. ${o.docs}\n`;
  }
}
await writeFile(new URL('llms.txt', root), llms);
console.log(`README table and llms.txt: ${platforms.length} platforms, ${opCount} endpoints`);
