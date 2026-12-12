import { addedUnavailableDateSchema, unavailableDateRequestSchema } from '@rota-ready/shared';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import { staffMemberKeyOrReject } from '#src/features/unavailable-dates/staff-member-key-param.js';
import type { AddUnavailableDateService } from './add-unavailable-date-service.js';

export function addUnavailableDateController(
  addUnavailableDate: AddUnavailableDateService,
): VenueRequestHandler<{ staffMemberId: string }> {
  return async (req, res) => {
    const request = parseBody(unavailableDateRequestSchema, req.body, res);
    if (!request) return;
    const staffMemberKey = staffMemberKeyOrReject(res, req.params.staffMemberId);
    if (!staffMemberKey) return;
    const result = await addUnavailableDate(staffMemberKey, request, res.locals.venue.timeZone);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(201).json(addedUnavailableDateSchema.parse(result.unavailableDate));
  };
}
