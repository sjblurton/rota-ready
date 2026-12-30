import { createServer, type Server } from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { anthropicAnswerModel, type ToolCallsEnding } from '#src/lib/answer-model.js';

interface FakeResponse {
  status: number;
  body: string;
}

interface SentRequest {
  betas: string;
  body: { tools: unknown; tool_choice: unknown; messages: unknown[] };
}

function sse(event: string, data: object) {
  return `event: ${event}\ndata: ${JSON.stringify({ type: event, ...data })}\n\n`;
}

function contentBlock(block: object, index: number, delta?: object) {
  return [
    sse('content_block_start', { index, content_block: block }),
    delta ? sse('content_block_delta', { index, delta }) : '',
    sse('content_block_stop', { index }),
  ].join('');
}

function textBlock(text: string, index: number) {
  return contentBlock({ type: 'text', text: '' }, index, { type: 'text_delta', text });
}

type MessageArguments = { stopReason: string; blocks: string };

function message({ stopReason, blocks }: MessageArguments): FakeResponse {
  const start = sse('message_start', {
    message: {
      id: 'msg_fake',
      type: 'message',
      role: 'assistant',
      model: 'claude-sonnet-5-5',
      content: [],
      stop_reason: null,
      stop_sequence: null,
      usage: { input_tokens: 100, output_tokens: 1 },
    },
  });
  const end = sse('message_delta', {
    delta: { stop_reason: stopReason, stop_sequence: null },
    usage: { output_tokens: 20 },
  });
  return { status: 200, body: start + blocks + end + sse('message_stop', {}) };
}

const TOOL_TURN = message({
  stopReason: 'tool_use',
  blocks: contentBlock({ type: 'tool_use', id: 'toolu_1', name: 'propose_shift', input: {} }, 0, {
    type: 'input_json_delta',
    partial_json: '{}',
  }),
});

const REFUSED_REQUEST: FakeResponse = {
  status: 400,
  body: JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'Refused' } }),
};

describe('the answer model', () => {
  let server: Server;
  let responses: FakeResponse[];
  let requests: SentRequest[];
  let ending: ToolCallsEnding;

  beforeEach(async () => {
    requests = [];
    server = createServer((request, response) => {
      let body = '';
      request.on('data', (chunk) => (body += String(chunk)));
      request.on('end', () => {
        requests.push({
          betas: String(request.headers['anthropic-beta']),
          body: JSON.parse(body) as SentRequest['body'],
        });
        const next = responses[requests.length - 1] ?? REFUSED_REQUEST;
        response.writeHead(next.status, {
          'content-type': next.status === 200 ? 'text/event-stream' : 'application/json',
        });
        response.end(next.body);
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  });

  afterEach(() => new Promise((resolve) => server.close(resolve)));

  async function callTool() {
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    const model = anthropicAnswerModel({
      apiKey: 'sk-ant-test',
      draftModel: 'claude-sonnet-5-5',
      baseURL: `http://127.0.0.1:${String(port)}`,
    });
    ending = await model.callTool({
      system: 'You draft a Week.',
      prompt: 'Draft it.',
      tool: { name: 'propose_shift', description: 'Add a Shift', inputSchema: { properties: {} } },
      maxTurns: 3,
      signal: new AbortController().signal,
      onToolCall: () => Promise.resolve({ accepted: true, reply: 'Added.' }),
    });
  }

  describe('when the last turn allowed still calls the tool', () => {
    beforeEach(async () => {
      responses = [
        TOOL_TURN,
        TOOL_TURN,
        TOOL_TURN,
        message({ stopReason: 'end_turn', blocks: textBlock('Friday is short.', 0) }),
      ];
      await callTool();
    });

    it('ends with the reply to one more request', () => {
      expect(ending).toMatchObject({ ok: true, reply: 'Friday is short.' });
    });

    it('withdraws the tool in that request', () => {
      expect(requests[3]?.body.messages.at(-1)).toMatchObject({
        role: 'system',
        content: [{ type: 'tool_removal', tool: { type: 'tool_reference', name: 'propose_shift' } }, { type: 'text' }],
      });
    });

    it('leaves the tools and tool choice as they were, so the cache still matches', () => {
      expect(requests[3]?.body).toMatchObject({ tools: requests[0]?.body.tools, tool_choice: { type: 'auto' } });
    });

    it('counts the tokens of all four requests', () => {
      expect(ending.usage.outputTokens).toBe(80);
    });
  });

  describe('when the request for that reply is refused', () => {
    beforeEach(async () => {
      responses = [TOOL_TURN, TOOL_TURN, TOOL_TURN, REFUSED_REQUEST];
      await callTool();
    });

    it('finishes the draft with no reply', () => {
      expect(ending).toMatchObject({ ok: true, reply: null });
    });
  });

  describe('when a turn ends with a reply before the last one allowed', () => {
    beforeEach(async () => {
      responses = [TOOL_TURN, message({ stopReason: 'end_turn', blocks: textBlock('Done.', 0) })];
      await callTool();
    });

    it('asks for no other', () => {
      expect(requests).toHaveLength(2);
    });
  });

  describe('when a fallback model takes over partway through the reply', () => {
    beforeEach(async () => {
      const handover = contentBlock(
        { type: 'fallback', from: { model: 'claude-sonnet-5-5' }, to: { model: 'claude-sonnet-5' } },
        1,
      );
      responses = [
        message({
          stopReason: 'end_turn',
          blocks: textBlock('Friday is ', 0) + handover + textBlock('still short.', 2),
        }),
      ];
      await callTool();
    });

    it('joins what the fallback model carried on from to what it wrote', () => {
      expect(ending).toMatchObject({ ok: true, reply: 'Friday is still short.' });
    });
  });
});
