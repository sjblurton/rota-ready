import { handlerFor } from '#src/contracts/endpoint.js';
import { removeUnavailableEveryWeekContract } from './remove-unavailable-every-week-contract.js';
import type { RemoveUnavailableEveryWeekService } from './remove-unavailable-every-week-service.js';

export function removeUnavailableEveryWeekController(removeUnavailableEveryWeek: RemoveUnavailableEveryWeekService) {
  return handlerFor(removeUnavailableEveryWeekContract, ({ venue, params }) =>
    removeUnavailableEveryWeek({
      id: params.unavailableEveryWeekId,
      staffMemberId: params.staffMemberId,
      venueId: venue.id,
    }),
  );
}
