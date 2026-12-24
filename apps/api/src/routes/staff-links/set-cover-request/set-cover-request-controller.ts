import type { Clock } from '#src/lib/clock.js';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toStaffLinkShift } from '#src/modules/staff-links/staff-link-shift-response.js';
import { setCoverRequestContract } from './set-cover-request-contract.js';
import type { SetCoverRequestService } from './set-cover-request-service.js';

export function setCoverRequestController(setCoverRequest: SetCoverRequestService, clock: Clock) {
  return handlerFor(setCoverRequestContract, async ({ staffMember, params, body }) => {
    const result = await setCoverRequest(staffMember, params.shiftId, body);
    return result.ok ? reply(toStaffLinkShift(result.shift, clock)) : result;
  });
}
