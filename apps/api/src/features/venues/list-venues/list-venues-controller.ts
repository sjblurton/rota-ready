import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toVenue, type CanAskAboutThisWeek } from '#src/features/venues/venue-response.js';
import { listVenuesContract } from './list-venues-contract.js';
import type { ListVenuesService } from './list-venues-service.js';

export function listVenuesController(listVenues: ListVenuesService, canAskAboutThisWeek: CanAskAboutThisWeek) {
  return handlerFor(listVenuesContract, async ({ user }) => {
    const list = await listVenues(user.id);
    return reply(list.map((venue) => toVenue(venue, canAskAboutThisWeek)));
  });
}
