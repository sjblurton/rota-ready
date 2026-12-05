import type { Response } from 'express';

const EVENT_STREAM_HEADERS = {
  'content-type': 'text/event-stream; charset=utf-8',
  'cache-control': 'no-cache, no-transform',
  connection: 'keep-alive',
  'x-accel-buffering': 'no',
};

export function abortOnDisconnect(res: Response): AbortSignal {
  const upstream = new AbortController();
  res.on('close', () => {
    if (!res.writableFinished) upstream.abort();
  });
  return upstream.signal;
}

export function openEventStream(res: Response, pingIntervalMs: number) {
  res.writeHead(200, EVENT_STREAM_HEADERS);
  res.flushHeaders();
  const ping = setInterval(() => res.write(': ping\n\n'), pingIntervalMs);
  res.once('close', () => clearInterval(ping));
  return {
    send({ event, data }: { event: string; data: unknown }) {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    },
    end() {
      clearInterval(ping);
      res.end();
    },
  };
}
