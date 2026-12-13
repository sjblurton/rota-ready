import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { addUnavailableEveryWeekContract } from './add-unavailable-every-week-contract.js';
import type { AddUnavailableEveryWeekService } from './add-unavailable-every-week-service.js';

export function addUnavailableEveryWeekController(addUnavailableEveryWeek: AddUnavailableEveryWeekService) {
  return handlerFor(addUnavailableEveryWeekContract, async ({ venue, params, body }) => {
    const result = await addUnavailableEveryWeek({ id: params.staffMemberId, venueId: venue.id }, body, venue.timeZone);
    return result.ok ? reply(result.unavailableEveryWeek) : result;
  });
}
