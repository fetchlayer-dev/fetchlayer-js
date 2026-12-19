/**
 * Ready-made tool definitions for LLM tool calling, generated from the same
 * OpenAPI specs as the client. Import from "@fetchlayer/sdk/tools".
 *
 * There are ~290 tools in total: pick the platforms or tools your agent needs,
 * since models choose better from a short list.
 */
import type { FetchLayer } from './client.js';
import { FetchLayerError } from './errors.js';
import { TOOL_DEFINITIONS } from './generated/tools.js';
import type { ToolDefinition } from './tools-types.js';

export type { ToolDefinition } from './tools-types.js';
export { TOOL_DEFINITIONS };

export interface ToolFilter {
  /** Client platform properties, e.g. ["reddit", "googleMaps"]. */
  platforms?: readonly string[];
  /** Exact tool names, e.g. ["twitter_search", "reddit_post"]. */
  names?: readonly string[];
}

/** Select tool definitions by platform and/or name. With no filter, returns all of them. */
export function getTools(filter: ToolFilter = {}): ToolDefinition[] {
  const unknownNames = filter.names?.filter((n) => !TOOL_DEFINITIONS.some((t) => t.name === n)) ?? [];
  if (unknownNames.length) throw new FetchLayerError(`Unknown FetchLayer tool(s): ${unknownNames.join(', ')}`, { code: 'unknown_tool' });
  return TOOL_DEFINITIONS.filter(
    (t) => (!filter.platforms || filter.platforms.includes(t.platform)) && (!filter.names || filter.names.includes(t.name)),
  );
}

/** Runs one tool call against the API and returns the parsed JSON response. */
export async function executeTool(client: FetchLayer, name: string, args: unknown, options?: { signal?: AbortSignal }): Promise<unknown> {
  const def = TOOL_DEFINITIONS.find((t) => t.name === name);
  if (!def) throw new FetchLayerError(`Unknown FetchLayer tool: ${name}`, { code: 'unknown_tool' });
  const input = typeof args === 'string' ? (args ? JSON.parse(args) : {}) : (args ?? {});
  const platform = (client as unknown as Record<string, Record<string, (p: unknown, o?: unknown) => Promise<unknown>>>)[def.platform];
  return platform[def.operation](input, options);
}

/** OpenAI Chat Completions `tools` array: `{ type: "function", function: { name, description, parameters } }`. */
export function toOpenAITools(filter?: ToolFilter) {
  return getTools(filter).map((t) => ({
    type: 'function' as const,
    function: { name: t.name, description: t.description, parameters: t.parameters },
  }));
}

/** OpenAI Responses API `tools` array: `{ type: "function", name, description, parameters }`. */
export function toOpenAIResponsesTools(filter?: ToolFilter) {
  return getTools(filter).map((t) => ({
    type: 'function' as const,
    name: t.name,
    description: t.description,
    parameters: t.parameters,
    strict: false,
  }));
}

/** Anthropic Messages API `tools` array: `{ name, description, input_schema }`. */
export function toAnthropicTools(filter?: ToolFilter) {
  return getTools(filter).map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters }));
}

/**
 * Vercel AI SDK tools, ready for `generateText({ tools })`. Pass `jsonSchema` from "ai"
 * (this package has no dependency on it):
 *
 * ```ts
 * import { jsonSchema, generateText } from 'ai';
 * const tools = toVercelAITools(fl, { jsonSchema, platforms: ['reddit'] });
 * ```
 */
export function toVercelAITools<S>(
  client: FetchLayer,
  options: ToolFilter & { jsonSchema: (schema: ToolDefinition['parameters']) => S },
): Record<string, { description: string; inputSchema: S; parameters: S; execute: (args: unknown, ctx?: { abortSignal?: AbortSignal }) => Promise<unknown> }> {
  const out: Record<string, { description: string; inputSchema: S; parameters: S; execute: (args: unknown, ctx?: { abortSignal?: AbortSignal }) => Promise<unknown> }> = {};
  for (const t of getTools(options)) {
    const schema = options.jsonSchema(t.parameters);
    out[t.name] = {
      description: t.description,
      inputSchema: schema, // AI SDK 5+
      parameters: schema, // AI SDK 4
      execute: (args, ctx) => executeTool(client, t.name, args, { signal: ctx?.abortSignal }),
    };
  }
  return out;
}
