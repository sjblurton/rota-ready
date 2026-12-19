import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toVenue, type VenueFeatures } from '#src/modules/venues/venue-response.js';
import { listVenuesContract } from './list-venues-contract.js';
import type { ListVenuesService } from './list-venues-service.js';

export function listVenuesController(listVenues: ListVenuesService, features: VenueFeatures) {
  return handlerFor(listVenuesContract, async ({ user }) => {
    const list = await listVenues(user.id);
    return reply(list.map(({ venue, role }) => toVenue(venue, features, role)));
  });
}
