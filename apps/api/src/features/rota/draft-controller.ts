import {
  apiErrorCode,
  draftEventName,
  draftEventSchema,
  draftInstructionsSchema,
  draftRequestSchema,
} from '@rota-ready/shared';
import { z } from 'zod';
import type { DepartmentRequestHandler } from '#src/features/departments/require-department.js';
import type { Clock } from '#src/lib/clock.js';
import { abortOnDisconnect, openEventStream } from '#src/lib/event-stream.js';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { DraftService } from './draft-service.js';
import type { RotaRequestHandler } from './rota-controller.js';
import { toShift } from './shift-controller.js';

const instructionIdSchema = z.uuid();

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
      stream.send(draftEventSchema.parse({ event: draftEventName.done, data: { shortfalls: drafted.shortfalls } }));
    } else {
      res.err = drafted.error instanceof Error ? drafted.error : new Error(String(drafted.error));
      stream.send(draftEventSchema.parse({ event: draftEventName.error, data: { code: apiErrorCode.draft_failed } }));
    }
    stream.end();
  };

  const getInstructions: RotaRequestHandler = async (req, res) => {
    res.json(draftInstructionsSchema.parse(await drafts.instructions(res.locals.department, req.params.weekStart)));
  };

  const removeInstruction: DepartmentRequestHandler<{ weekStart: string; instructionId: string }> = async (req, res) => {
    const id = instructionIdSchema.safeParse(req.params.instructionId);
    if (!id.success) return sendError(res, apiErrorCode.not_found);
    const result = await drafts.removeInstruction(res.locals.department, req.params.weekStart, id.data);
    if (!result.ok) return sendError(res, result.code);
    res.status(204).end();
  };

  return { draftRota, getInstructions, removeInstruction };
}
