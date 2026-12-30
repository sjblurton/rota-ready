import { createInterface } from 'node:readline';
import type { Readable, Writable } from 'node:stream';
import { z } from 'zod';
import { PICTURE_TYPES, type PictureType } from './brief.ts';

type Content = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: PictureType };

export type Tool<Name extends string = string> = {
  name: Name;
  description: string;
  input: z.ZodType;
  call: (input: unknown) => Promise<Content[]>;
};

type ToolArguments<Name extends string, Input extends z.ZodType> = {
  name: Name;
  description: string;
  input: Input;
  call: (input: z.output<Input>) => Promise<Content[]>;
};

export function tool<Name extends string, Input extends z.ZodType>({
  name,
  description,
  input,
  call,
}: ToolArguments<Name, Input>): Tool<Name> {
  return { name, description, input, call: async (raw) => call(input.parse(raw)) };
}

export const text = (value: string): Content => ({ type: 'text', text: value });

export const image = (picture: Buffer, mimeType: PictureType = PICTURE_TYPES['.png']): Content => ({
  type: 'image',
  data: picture.toString('base64'),
  mimeType,
});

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
      tools: tools.map(({ name, description, input }) => ({
        name,
        description,
        inputSchema: z.toJSONSchema(input, { io: 'input' }),
      })),
    };
  }
  if (method !== 'tools/call') {
    return null;
  }
  return called(params, tools);
}

async function called({ name, arguments: input = {} }: Record<string, unknown>, tools: Tool[]) {
  const wanted = tools.find((one) => one.name === name);
  if (!wanted) {
    return refusal(`There is no tool called ${String(name)}.`);
  }
  try {
    return { content: await wanted.call(input) };
  } catch (error) {
    return refusal(reasonOf(error));
  }
}

function reasonOf(error: unknown) {
  return error instanceof z.ZodError ? `Not done. Send it again.\n${z.prettifyError(error)}` : String(error);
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
