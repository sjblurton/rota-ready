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
    if (!found.ok) {
      sendError(res, found.code);
      return;
    }
    const request = parseBody(shiftResponseRequestSchema, req.body, res);
    if (!request) return;
    const shiftId = shiftIdSchema.safeParse(req.params.shiftId);
    if (!shiftId.success) {
      sendError(res, apiErrorCode.not_found);
      return;
    }
    const result = await respondToShift(found.staffMember, shiftId.data, request);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.json(toStaffLinkShift(result.shift, clock));
  };
}
