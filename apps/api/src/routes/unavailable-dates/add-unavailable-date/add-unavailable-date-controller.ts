import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { addUnavailableDateContract } from './add-unavailable-date-contract.js';
import type { AddUnavailableDateService } from './add-unavailable-date-service.js';

export function addUnavailableDateController(addUnavailableDate: AddUnavailableDateService) {
  return handlerFor(addUnavailableDateContract, async ({ venue, params, body }) => {
    const result = await addUnavailableDate({ id: params.staffMemberId, venueId: venue.id }, body, venue.timeZone);
    return result.ok ? reply(result.unavailableDate) : result;
  });
}
