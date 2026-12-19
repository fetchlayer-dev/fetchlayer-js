// OpenAI function calling with FetchLayer tools (npm i openai).
import OpenAI from 'openai';
import { FetchLayer } from '@fetchlayer/sdk';
import { toOpenAITools, executeTool } from '@fetchlayer/sdk/tools';

const fl = new FetchLayer();
const openai = new OpenAI();
const tools = toOpenAITools({ platforms: ['reddit', 'googleMaps'] });

const messages: OpenAI.ChatCompletionMessageParam[] = [{ role: 'user', content: 'What are people on r/webdev saying about Bun this week?' }];
for (let turn = 0; turn < 5; turn++) {
  const res = await openai.chat.completions.create({ model: 'gpt-5', messages, tools });
  const msg = res.choices[0]!.message;
  messages.push(msg);
  if (!msg.tool_calls?.length) {
    console.log(msg.content);
    break;
  }
  for (const call of msg.tool_calls) {
    if (call.type !== 'function') continue;
    const result = await executeTool(fl, call.function.name, call.function.arguments);
    messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) });
  }
}
