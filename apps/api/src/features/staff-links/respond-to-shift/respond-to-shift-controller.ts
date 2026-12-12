import { apiErrorCode, shiftResponseRequestSchema } from '@rota-ready/shared';
import type { Request, Response } from 'express';
import { z } from 'zod';
import type { Clock } from '#src/lib/clock.js';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { StaffLinkService } from '#src/features/staff-links/staff-link-service.js';
import { toStaffLinkShift } from '#src/features/staff-links/staff-link-shift-response.js';
import type { RespondToShiftService } from './respond-to-shift-service.js';

const shiftIdSchema = z.uuid();

export function respondToShiftController(
  staffLinks: StaffLinkService,
  respondToShift: RespondToShiftService,
  clock: Clock,
) {
  return async (req: Request<{ token: string; shiftId: string }>, res: Response) => {
    const found = await staffLinks.staffMemberFor(req.params.token);
    if (!found.ok) return sendError(res, found.code);
    const request = parseBody(shiftResponseRequestSchema, req.body, res);
    if (!request) return;
    const shiftId = shiftIdSchema.safeParse(req.params.shiftId);
    if (!shiftId.success) return sendError(res, apiErrorCode.not_found);
    const result = await respondToShift(found.staffMember, shiftId.data, request);
    if (!result.ok) return sendError(res, result.code);
    res.json(toStaffLinkShift(result.shift, clock));
  };
}
