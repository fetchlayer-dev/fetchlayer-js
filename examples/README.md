# Examples

Set `FETCHLAYER_API_KEY` first ([get a key](https://fetchlayer.dev/signin)). Every call is one billed request.

| File | Shows |
| --- | --- |
| [quickstart.mjs](https://github.com/fetchlayer-dev/fetchlayer-js/blob/main/examples/quickstart.mjs) | The 5-line quick start |
| [pagination.ts](https://github.com/fetchlayer-dev/fetchlayer-js/blob/main/examples/pagination.ts) | `.pages()`, `.items()` and manual cursors |
| [errors-and-timeouts.ts](https://github.com/fetchlayer-dev/fetchlayer-js/blob/main/examples/errors-and-timeouts.ts) | Typed errors, retries, `timeoutMs`, `partialResults` |
| [openai-tools.ts](https://github.com/fetchlayer-dev/fetchlayer-js/blob/main/examples/openai-tools.ts) | OpenAI function calling |
| [vercel-ai-sdk.ts](https://github.com/fetchlayer-dev/fetchlayer-js/blob/main/examples/vercel-ai-sdk.ts) | Vercel AI SDK tools |

Run a TypeScript example with `npx tsx examples/pagination.ts`, `bun examples/pagination.ts` or `deno run -A examples/pagination.ts`.
