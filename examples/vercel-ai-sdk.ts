// Vercel AI SDK (npm i ai @ai-sdk/anthropic).
import { generateText, jsonSchema, stepCountIs } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { FetchLayer } from '@fetchlayer/sdk';
import { toVercelAITools } from '@fetchlayer/sdk/tools';

const fl = new FetchLayer();

const { text } = await generateText({
  model: anthropic('claude-sonnet-5-5'),
  tools: toVercelAITools(fl, { jsonSchema, platforms: ['trustpilot', 'appstore'] }),
  stopWhen: stepCountIs(5),
  prompt: 'Summarise the latest Trustpilot reviews for notion.so.',
});
console.log(text);
