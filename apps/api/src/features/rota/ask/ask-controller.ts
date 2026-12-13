import { apiErrorCode, askEventName, askEventSchema, askRequestSchema, type AskEvent } from '@rota-ready/shared';
import type { Response } from 'express';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { AskSettings } from '#src/features/rota/ask-settings.js';
import type { AskService } from './ask-service.js';

const EVENT_STREAM_HEADERS = {
  'content-type': 'text/event-stream; charset=utf-8',
  'cache-control': 'no-cache, no-transform',
  connection: 'keep-alive',
  'x-accel-buffering': 'no',
};

function writeEvent(res: Response, askEvent: AskEvent) {
  const { event, data } = askEventSchema.parse(askEvent);
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export function askController(ask: AskService, { pingIntervalMs }: AskSettings) {
  const askAboutThisWeek: VenueRequestHandler<{ weekStart: string }> = async (req, res) => {
    const body = parseBody(askRequestSchema, req.body, res);
    if (!body) return;
    const upstream = new AbortController();
    res.on('close', () => {
      if (!res.writableFinished) upstream.abort();
    });
    const result = await ask(res.locals.venue, res.locals.userId, req.params.weekStart, body.question, upstream.signal);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.writeHead(200, EVENT_STREAM_HEADERS);
    res.flushHeaders();
    const ping = setInterval(() => res.write(': ping\n\n'), pingIntervalMs);
    res.once('close', () => clearInterval(ping));
    try {
      for await (const text of result.answer) writeEvent(res, { event: askEventName.delta, data: { text } });
      writeEvent(res, { event: askEventName.done, data: {} });
    } catch (error) {
      if (upstream.signal.aborted) return;
      res.err = error instanceof Error ? error : new Error(String(error));
      writeEvent(res, { event: askEventName.error, data: { code: apiErrorCode.ask_failed } });
    } finally {
      clearInterval(ping);
    }
    res.end();
  };

  return { askAboutThisWeek };
}
