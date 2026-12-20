import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { anthropicAnswerModel, type ToolCallsEnding } from '#src/lib/answer-model.js';
import { startClaudeLogProxy, type ClaudeLogProxy, type LoggedCall } from './claude-log-proxy.js';

const SECRET_KEY = 'sk-ant-test-secret-key-1234';

const SHIFT = { staff_member: 's1', date: '2026-01-13', start: '09:00', end: '17:00', role: 'Chef' };

function sse(event: string, data: object) {
  return `event: ${event}\ndata: ${JSON.stringify({ type: event, ...data })}\n\n`;
}

function messageStart() {
  return sse('message_start', {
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
}

function toolUseBlock() {
  return (
    sse('content_block_start', {
      index: 0,
      content_block: { type: 'tool_use', id: 'toolu_1', name: 'propose_shift', input: {} },
    }) +
    sse('content_block_delta', { index: 0, delta: { type: 'input_json_delta', partial_json: JSON.stringify(SHIFT) } }) +
    sse('content_block_stop', { index: 0 })
  );
}

function messageEnd(stopReason: string) {
  return (
    sse('message_delta', { delta: { stop_reason: stopReason, stop_sequence: null }, usage: { output_tokens: 20 } }) +
    sse('message_stop', {})
  );
}

async function loggedCalls(logFile: string): Promise<LoggedCall[]> {
  const text = await readFile(logFile, 'utf8');
  return text
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as LoggedCall);
}

describe('the Claude log proxy', () => {
  let folder: string;
  let logFile: string;
  let upstream: Server;
  let upstreamUrl: string;
  let proxy: ClaudeLogProxy;
  let upstreamHeaders: IncomingHttpHeaders;
  let releaseSecondHalf: () => void;
  let secondHalfReleased: Promise<void>;

  beforeEach(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'claude-log-'));
    logFile = path.join(folder, 'calls.jsonl');
    const secondHalf: PromiseWithResolvers<void> = Promise.withResolvers();
    secondHalfReleased = secondHalf.promise;
    releaseSecondHalf = secondHalf.resolve;
    upstream = createServer((req, res) => {
      upstreamHeaders = req.headers;
      req.resume();
      req.on('end', () => {
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        res.write(messageStart() + toolUseBlock());
        void secondHalfReleased.then(() => {
          res.end(messageEnd('end_turn'));
        });
      });
    });
    await new Promise<void>((resolve) => upstream.listen(0, '127.0.0.1', resolve));
    const address = upstream.address();
    upstreamUrl = `http://127.0.0.1:${String(typeof address === 'object' && address ? address.port : 0)}`;
    proxy = await startClaudeLogProxy({ upstream: upstreamUrl, logFile, port: 0, nodeEnv: 'development' });
  });

  afterEach(async () => {
    releaseSecondHalf();
    await proxy.close();
    upstream.closeAllConnections();
    await new Promise((resolve) => upstream.close(resolve));
    await rm(folder, { recursive: true, force: true });
  });

  describe('when a request carries an x-api-key header', () => {
    let response: Response;
    let loggedText: string;

    beforeEach(async () => {
      releaseSecondHalf();
      response = await fetch(`http://127.0.0.1:${String(proxy.port)}/v1/messages`, {
        method: 'POST',
        headers: { 'x-api-key': SECRET_KEY, authorization: `Bearer ${SECRET_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model: 'claude-sonnet-5-5', messages: [{ role: 'user', content: 'Hello' }] }),
      });
      await response.text();
      loggedText = await readFile(logFile, 'utf8');
    });

    it('sends the key on to Claude', () => {
      expect(upstreamHeaders['x-api-key']).toBe(SECRET_KEY);
    });

    it('leaves no trace of the key in the log', () => {
      expect(loggedText).not.toContain(SECRET_KEY);
    });

    it('leaves no header name in the log', () => {
      expect(loggedText).not.toMatch(/x-api-key|authorization|headers/i);
    });

    it('logs the request body and the whole reply', async () => {
      const [call] = await loggedCalls(logFile);
      expect(call).toMatchObject({
        method: 'POST',
        path: '/v1/messages',
        status: 200,
        request: { messages: [{ role: 'user', content: 'Hello' }] },
      });
      expect(call?.response).toContain('propose_shift');
    });
  });

  describe('when Claude streams a reply', () => {
    it('passes each part on while the rest is still to come', async () => {
      const response = await fetch(`http://127.0.0.1:${String(proxy.port)}/v1/messages`, {
        method: 'POST',
        body: '{}',
      });
      if (!response.body) {
        throw new Error('The response has no body');
      }
      const reader: ReadableStreamDefaultReader<Uint8Array> = response.body.getReader();
      const first = await reader.read();
      expect(new TextDecoder().decode(first.value)).toContain('propose_shift');
    });
  });

  describe('when the answer model drafts through the proxy', () => {
    let ending: ToolCallsEnding;
    let proposals: unknown[];

    beforeEach(async () => {
      proposals = [];
      const model = anthropicAnswerModel({
        apiKey: SECRET_KEY,
        draftModel: 'claude-sonnet-5-5',
        baseURL: `http://127.0.0.1:${String(proxy.port)}`,
      });
      const drafting = model.callTool({
        system: 'You draft a Week.',
        prompt: 'Draft it.',
        tool: { name: 'propose_shift', description: 'Add a Shift', inputSchema: { properties: {} } },
        maxTurns: 1,
        signal: new AbortController().signal,
        onToolCall: (input) => {
          proposals.push(input);
          releaseSecondHalf();
          return Promise.resolve({ accepted: true, reply: 'Added.' });
        },
      });
      ending = await drafting;
    });

    it('hands each proposal to the draft as the model finishes it', () => {
      expect(proposals).toEqual([SHIFT]);
    });

    it('finishes the draft', () => {
      expect(ending.ok).toBe(true);
    });

    it('logs the request the model sent', async () => {
      const [call] = await loggedCalls(logFile);
      expect(call?.request).toMatchObject({ model: 'claude-sonnet-5-5', messages: [{ content: 'Draft it.' }] });
    });
  });

  describe('when it starts with NODE_ENV=production', () => {
    it('refuses', async () => {
      await expect(
        startClaudeLogProxy({ upstream: upstreamUrl, logFile, port: 0, nodeEnv: 'production' }),
      ).rejects.toThrow('NODE_ENV is production');
    });
  });
});
