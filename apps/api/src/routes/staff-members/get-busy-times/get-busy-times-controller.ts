import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { getBusyTimesContract } from './get-busy-times-contract.js';
import type { GetBusyTimesService } from './get-busy-times-service.js';

export function getBusyTimesController(getBusyTimes: GetBusyTimesService) {
  return handlerFor(getBusyTimesContract, async ({ venue, params }) => {
    const result = await getBusyTimes({
      staffMemberKey: { id: params.staffMemberId, venueId: venue.id },
      date: params.date,
      timeZone: venue.timeZone,
    });
    return result.ok ? reply(result.busyTimes) : result;
  });
}
