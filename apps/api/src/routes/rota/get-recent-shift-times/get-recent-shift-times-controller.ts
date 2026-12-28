import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { getRecentShiftTimesContract } from './get-recent-shift-times-contract.js';
import type { GetRecentShiftTimesService } from './get-recent-shift-times-service.js';

export function getRecentShiftTimesController(getRecentShiftTimes: GetRecentShiftTimesService) {
  return handlerFor(getRecentShiftTimesContract, async ({ venue, params }) =>
    reply(
      await getRecentShiftTimes({
        departmentId: params.departmentId,
        staffMemberId: params.staffMemberId,
        timeZone: venue.timeZone,
      }),
    ),
  );
}
