import { apiErrorCode, draftEventName, draftEventSchema, draftRequestSchema } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import { abortOnDisconnect, openEventStream } from '#src/lib/event-stream.js';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { DraftService } from './draft-service.js';
import type { RotaRequestHandler } from './rota-controller.js';
import { toShift } from './shift-controller.js';

export function draftController(drafts: DraftService, clock: Clock, pingIntervalMs: number) {
  const draftRota: RotaRequestHandler = async (req, res) => {
    const body = parseBody(draftRequestSchema, req.body, res);
    if (!body) return;
    const signal = abortOnDisconnect(res);
    const { venue, department, userId } = res.locals;
    const result = await drafts.start(venue, department, userId, req.params.weekStart, body, signal);
    if (!result.ok) return sendError(res, result.code);
    const stream = openEventStream(res, pingIntervalMs);
    const drafted = await result.draft(({ shift, rotaStatus }) =>
      stream.send(draftEventSchema.parse({ event: draftEventName.shift, data: toShift(shift, rotaStatus, clock.now(), false) })),
    );
    if (!drafted.ok && drafted.stopped) return;
    if (drafted.ok) {
      stream.send(draftEventSchema.parse({ event: draftEventName.done, data: {} }));
    } else {
      res.err = drafted.error instanceof Error ? drafted.error : new Error(String(drafted.error));
      stream.send(draftEventSchema.parse({ event: draftEventName.error, data: { code: apiErrorCode.draft_failed } }));
    }
    stream.end();
  };

  return { draftRota };
}
