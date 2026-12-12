import type { Response } from 'express';
import { sendError } from '#src/lib/http-errors.js';
import type { VenueMemberLocals, VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import { idOrReject, staffMemberKeyOrReject } from '#src/features/unavailable-every-week/staff-member-key-param.js';
import type { UnavailableEveryWeekKey } from './remove-unavailable-every-week-data.js';
import type { RemoveUnavailableEveryWeekService } from './remove-unavailable-every-week-service.js';

function unavailableEveryWeekKeyOrReject(
  res: Response<unknown, VenueMemberLocals>,
  { staffMemberId, unavailableEveryWeekId }: { staffMemberId: string; unavailableEveryWeekId: string },
): UnavailableEveryWeekKey | undefined {
  const staffMemberKey = staffMemberKeyOrReject(res, staffMemberId);
  if (!staffMemberKey) return undefined;
  const id = idOrReject(res, unavailableEveryWeekId);
  return id === undefined ? undefined : { id, staffMemberId: staffMemberKey.id, venueId: staffMemberKey.venueId };
}

export function removeUnavailableEveryWeekController(
  removeUnavailableEveryWeek: RemoveUnavailableEveryWeekService,
): VenueRequestHandler<{ staffMemberId: string; unavailableEveryWeekId: string }> {
  return async (req, res) => {
    const key = unavailableEveryWeekKeyOrReject(res, req.params);
    if (!key) return;
    const result = await removeUnavailableEveryWeek(key);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(204).end();
  };
}
