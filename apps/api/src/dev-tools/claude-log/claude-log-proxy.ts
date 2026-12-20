import { appendFile, mkdir } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import { buffer } from 'node:stream/consumers';
import { z } from 'zod';
import { scriptLog } from '#src/dev-tools/script-logger/script-logger.js';

export const CLAUDE_API_URL = 'https://api.anthropic.com';

export const DEFAULT_PROXY_PORT = 8787;

const NOT_FORWARDED_REQUEST_HEADERS = new Set(['host', 'connection', 'content-length', 'accept-encoding']);

const NOT_FORWARDED_RESPONSE_HEADERS = new Set([
  'connection',
  'content-length',
  'content-encoding',
  'transfer-encoding',
]);

const loggedCallSchema = z.object({
  at: z.string(),
  method: z.string(),
  path: z.string(),
  status: z.number(),
  request: z.unknown(),
  response: z.string(),
});

export type LoggedCall = z.infer<typeof loggedCallSchema>;

export function loggedCallOf(value: unknown): LoggedCall | null {
  const parsed = loggedCallSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export interface ClaudeLogProxyOptions {
  upstream: string;
  logFile: string;
  port: number;
  nodeEnv: string | undefined;
}

export interface ClaudeLogProxy {
  port: number;
  close(): Promise<void>;
}

function parsedOrText(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function bodyOf(req: IncomingMessage): Promise<Buffer> {
  return buffer(req);
}

function forwardedHeaders(req: IncomingMessage): Headers {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined || NOT_FORWARDED_REQUEST_HEADERS.has(name)) {
      continue;
    }
    headers.set(name, Array.isArray(value) ? value.join(', ') : value);
  }
  return headers;
}

function forwardedResponseHeaders(upstream: Response): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const [name, value] of upstream.headers) {
    if (!NOT_FORWARDED_RESPONSE_HEADERS.has(name)) {
      headers[name] = value;
    }
  }
  return headers;
}

type Relayed = { status: number; response: string };

type RelayToUpstreamArguments = {
  req: IncomingMessage;
  res: ServerResponse;
  url: string;
  requestBody: Buffer;
  relayed: Relayed;
};

async function relayToUpstream({ req, res, url, requestBody, relayed }: RelayToUpstreamArguments) {
  const gone = new AbortController();
  res.on('close', () => {
    gone.abort();
  });
  const answer = await fetch(url, {
    method: req.method ?? 'GET',
    headers: forwardedHeaders(req),
    ...(requestBody.length > 0 && { body: new Uint8Array(requestBody) }),
    signal: gone.signal,
  });
  relayed.status = answer.status;
  res.writeHead(answer.status, forwardedResponseHeaders(answer));
  const decoder = new TextDecoder();
  if (answer.body) {
    const reader: ReadableStreamDefaultReader<Uint8Array> = answer.body.getReader();
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      relayed.response += decoder.decode(part.value, { stream: true });
      res.write(part.value);
    }
  }
  relayed.response += decoder.decode();
}

async function relay(
  req: IncomingMessage,
  res: ServerResponse,
  { upstream, logFile }: Pick<ClaudeLogProxyOptions, 'upstream' | 'logFile'>,
) {
  const method = req.method ?? 'GET';
  const path = req.url ?? '/';
  const requestBody = await bodyOf(req);
  const relayed: Relayed = { status: 502, response: '' };
  try {
    await relayToUpstream({ req, res, url: `${upstream.replace(/\/$/, '')}${path}`, requestBody, relayed });
  } catch (error) {
    relayed.response += `proxy error: ${error instanceof Error ? error.message : String(error)}`;
    if (!res.headersSent) {
      res.writeHead(502, { 'content-type': 'text/plain' });
    }
  }
  const call: LoggedCall = {
    at: new Date().toISOString(),
    method,
    path,
    status: relayed.status,
    request: parsedOrText(requestBody.toString()),
    response: relayed.response,
  };
  await appendFile(logFile, `${JSON.stringify(call)}\n`).catch((error: unknown) => {
    scriptLog.error(`Could not write the Claude log: ${error instanceof Error ? error.message : String(error)}`);
  });
  res.end();
}

export async function startClaudeLogProxy({
  upstream,
  logFile,
  port,
  nodeEnv,
}: ClaudeLogProxyOptions): Promise<ClaudeLogProxy> {
  if (nodeEnv === 'production') {
    throw new Error('The Claude log proxy is for local development: NODE_ENV is production.');
  }
  await mkdir(path.dirname(logFile), { recursive: true });
  const server = createServer((req, res) => {
    void relay(req, res, { upstream, logFile });
  });
  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  const address = server.address();
  const listeningOn = typeof address === 'object' && address ? address.port : port;
  return {
    port: listeningOn,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
        server.closeAllConnections();
      }),
  };
}
