import type { Response } from 'express';
import { sendError } from '#src/lib/http-errors.js';
import type { VenueMemberLocals, VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import { idOrReject, staffMemberKeyOrReject } from '#src/features/unavailable-dates/staff-member-key-param.js';
import type { UnavailableDateKey } from './remove-unavailable-date-data.js';
import type { RemoveUnavailableDateService } from './remove-unavailable-date-service.js';

function unavailableDateKeyOrReject(
  res: Response<unknown, VenueMemberLocals>,
  { staffMemberId, unavailableDateId }: { staffMemberId: string; unavailableDateId: string },
): UnavailableDateKey | undefined {
  const staffMemberKey = staffMemberKeyOrReject(res, staffMemberId);
  if (!staffMemberKey) return undefined;
  const id = idOrReject(res, unavailableDateId);
  return id === undefined ? undefined : { id, staffMemberId: staffMemberKey.id, venueId: staffMemberKey.venueId };
}

export function removeUnavailableDateController(
  removeUnavailableDate: RemoveUnavailableDateService,
): VenueRequestHandler<{ staffMemberId: string; unavailableDateId: string }> {
  return async (req, res) => {
    const key = unavailableDateKeyOrReject(res, req.params);
    if (!key) return;
    const result = await removeUnavailableDate(key);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(204).end();
  };
}
