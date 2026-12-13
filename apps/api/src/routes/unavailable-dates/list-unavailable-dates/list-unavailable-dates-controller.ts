import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { listUnavailableDatesContract } from './list-unavailable-dates-contract.js';
import type { ListUnavailableDatesService } from './list-unavailable-dates-service.js';

export function listUnavailableDatesController(listUnavailableDates: ListUnavailableDatesService) {
  return handlerFor(listUnavailableDatesContract, async ({ venue }) => reply(await listUnavailableDates(venue.id)));
}
