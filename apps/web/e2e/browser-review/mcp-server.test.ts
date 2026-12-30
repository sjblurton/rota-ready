import { PassThrough } from 'node:stream';
import { text as readAll } from 'node:stream/consumers';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { serve, text, tool, type Tool } from './mcp-server.ts';

const tools: Tool[] = [
  tool({
    name: 'look',
    description: 'See.',
    input: z.object({ size: z.string() }),
    call: () => Promise.resolve([text('a screen')]),
  }),
];

async function replyTo(message: object) {
  const input = new PassThrough();
  const output = new PassThrough();
  input.end(`${JSON.stringify({ jsonrpc: '2.0', id: 1, ...message })}\n`);
  await serve({ tools, input, output });
  output.end();
  return JSON.parse(await readAll(output)) as { result?: unknown; error?: unknown };
}

describe('when the tools are listed', () => {
  let reply: Awaited<ReturnType<typeof replyTo>>;

  beforeEach(async () => {
    reply = await replyTo({ method: 'tools/list' });
  });

  it('names each with what it takes', () => {
    expect(reply.result).toEqual({
      tools: [
        {
          name: 'look',
          description: 'See.',
          inputSchema: expect.objectContaining({
            properties: { size: { type: 'string' } },
            required: ['size'],
          }) as object,
        },
      ],
    });
  });
});

describe('when a tool is called', () => {
  let reply: Awaited<ReturnType<typeof replyTo>>;

  beforeEach(async () => {
    reply = await replyTo({ method: 'tools/call', params: { name: 'look', arguments: { size: 'phone' } } });
  });

  it('answers with what the tool saw', () => {
    expect(reply.result).toEqual({ content: [{ type: 'text', text: 'a screen' }] });
  });
});

describe('when a tool it does not have is called', () => {
  let reply: Awaited<ReturnType<typeof replyTo>>;

  beforeEach(async () => {
    reply = await replyTo({ method: 'tools/call', params: { name: 'read_file', arguments: { size: 'phone' } } });
  });

  it('refuses', () => {
    expect(reply.result).toEqual({
      content: [{ type: 'text', text: 'There is no tool called read_file.' }],
      isError: true,
    });
  });
});

describe('when a tool is called with an input missing', () => {
  let reply: Awaited<ReturnType<typeof replyTo>>;

  beforeEach(async () => {
    reply = await replyTo({ method: 'tools/call', params: { name: 'look', arguments: {} } });
  });

  it('asks for it again', () => {
    expect(JSON.stringify(reply.result)).toContain('Send it again.');
  });

  it('names the missing field', () => {
    expect(JSON.stringify(reply.result)).toContain('size');
  });
});
