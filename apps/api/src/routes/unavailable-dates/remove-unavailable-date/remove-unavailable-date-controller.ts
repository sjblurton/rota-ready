import { handlerFor } from '#src/contracts/endpoint.js';
import { removeUnavailableDateContract } from './remove-unavailable-date-contract.js';
import type { RemoveUnavailableDateService } from './remove-unavailable-date-service.js';

export function removeUnavailableDateController(removeUnavailableDate: RemoveUnavailableDateService) {
  return handlerFor(removeUnavailableDateContract, ({ venue, params }) =>
    removeUnavailableDate({ id: params.unavailableDateId, staffMemberId: params.staffMemberId, venueId: venue.id }),
  );
}
