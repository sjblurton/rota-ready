import type { Clock } from '#src/lib/clock.js';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toStaffLinkShift } from '#src/features/staff-links/staff-link-shift-response.js';
import { respondToShiftContract } from './respond-to-shift-contract.js';
import type { RespondToShiftService } from './respond-to-shift-service.js';

export function respondToShiftController(respondToShift: RespondToShiftService, clock: Clock) {
  return handlerFor(respondToShiftContract, async ({ staffMember, params, body }) => {
    const result = await respondToShift(staffMember, params.shiftId, body);
    return result.ok ? reply(toStaffLinkShift(result.shift, clock)) : result;
  });
}
