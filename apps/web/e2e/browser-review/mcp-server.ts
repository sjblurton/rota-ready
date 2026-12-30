import { createInterface } from 'node:readline';
import type { Readable, Writable } from 'node:stream';

type Content = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: 'image/png' };

export type Tool = {
  name: string;
  description: string;
  properties?: Record<string, object>;
  call: (input: Record<string, unknown>) => Promise<Content[]>;
};

export const text = (value: string): Content => ({ type: 'text', text: value });

export const image = (png: Buffer): Content => ({ type: 'image', data: png.toString('base64'), mimeType: 'image/png' });

const METHOD_NOT_FOUND = -32_601;

type Message = { id?: number | string; method: string; params?: Record<string, unknown> };

async function resultOf({ method, params = {} }: Message, tools: Tool[]) {
  if (method === 'initialize') {
    return {
      protocolVersion: params.protocolVersion,
      capabilities: { tools: {} },
      serverInfo: { name: 'app', version: '1.0.0' },
    };
  }
  if (method === 'ping') {
    return {};
  }
  if (method === 'tools/list') {
    return {
      tools: tools.map(({ name, description, properties = {} }) => ({
        name,
        description,
        inputSchema: { type: 'object', properties, required: Object.keys(properties) },
      })),
    };
  }
  if (method !== 'tools/call') {
    return null;
  }
  return called(params, tools);
}

async function called({ name, arguments: input = {} }: Record<string, unknown>, tools: Tool[]) {
  const tool = tools.find((one) => one.name === name);
  if (!tool) {
    return refusal(`There is no tool called ${String(name)}.`);
  }
  try {
    return { content: await tool.call(input as Record<string, unknown>) };
  } catch (error) {
    return refusal(String(error));
  }
}

function refusal(reason: string) {
  return { content: [text(reason)], isError: true };
}

type ServeArguments = { tools: Tool[]; input: Readable; output: Writable };

export async function serve({ tools, input, output }: ServeArguments) {
  const lines = createInterface({ input });
  for await (const line of lines) {
    const message = JSON.parse(line) as Message;
    if (message.id === undefined) {
      continue;
    }
    const result = await resultOf(message, tools);
    const reply = result ? { result } : { error: { code: METHOD_NOT_FOUND, message: 'Method not found' } };
    output.write(JSON.stringify({ jsonrpc: '2.0', id: message.id, ...reply }) + '\n');
  }
}
