import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { listUnavailableEveryWeekContract } from './list-unavailable-every-week-contract.js';
import type { ListUnavailableEveryWeekService } from './list-unavailable-every-week-service.js';

export function listUnavailableEveryWeekController(listUnavailableEveryWeek: ListUnavailableEveryWeekService) {
  return handlerFor(listUnavailableEveryWeekContract, async ({ venue }) =>
    reply(await listUnavailableEveryWeek(venue.id)),
  );
}
