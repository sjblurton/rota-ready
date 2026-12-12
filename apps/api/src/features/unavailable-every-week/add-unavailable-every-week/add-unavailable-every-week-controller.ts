import { addedUnavailableEveryWeekSchema, unavailableEveryWeekRequestSchema } from '@rota-ready/shared';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import { staffMemberKeyOrReject } from '#src/features/unavailable-every-week/staff-member-key-param.js';
import type { AddUnavailableEveryWeekService } from './add-unavailable-every-week-service.js';

export function addUnavailableEveryWeekController(
  addUnavailableEveryWeek: AddUnavailableEveryWeekService,
): VenueRequestHandler<{ staffMemberId: string }> {
  return async (req, res) => {
    const request = parseBody(unavailableEveryWeekRequestSchema, req.body, res);
    if (!request) return;
    const staffMemberKey = staffMemberKeyOrReject(res, req.params.staffMemberId);
    if (!staffMemberKey) return;
    const result = await addUnavailableEveryWeek(staffMemberKey, request, res.locals.venue.timeZone);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(201).json(addedUnavailableEveryWeekSchema.parse(result.unavailableEveryWeek));
  };
}
