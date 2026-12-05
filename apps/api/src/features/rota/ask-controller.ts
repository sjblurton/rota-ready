import { apiErrorCode, askEventName, askEventSchema, askRequestSchema } from '@rota-ready/shared';
import { abortOnDisconnect, openEventStream } from '#src/lib/event-stream.js';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { AskService } from './ask-service.js';
import type { AskSettings } from './ask-settings.js';
import type { RotaRequestHandler } from './rota-controller.js';

export function askController(asks: AskService, { pingIntervalMs }: AskSettings) {
  const askAboutThisWeek: RotaRequestHandler = async (req, res) => {
    const body = parseBody(askRequestSchema, req.body, res);
    if (!body) return;
    const signal = abortOnDisconnect(res);
    const result = await asks.ask(res.locals.venue, res.locals.userId, req.params.weekStart, body.question, signal);
    if (!result.ok) return sendError(res, result.code);
    const stream = openEventStream(res, pingIntervalMs);
    try {
      for await (const text of result.answer) {
        stream.send(askEventSchema.parse({ event: askEventName.delta, data: { text } }));
      }
      stream.send(askEventSchema.parse({ event: askEventName.done, data: {} }));
    } catch (error) {
      if (signal.aborted) return;
      res.err = error instanceof Error ? error : new Error(String(error));
      stream.send(askEventSchema.parse({ event: askEventName.error, data: { code: apiErrorCode.ask_failed } }));
    }
    stream.end();
  };

  return { askAboutThisWeek };
}
