import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toVenue, type VenueFeatures } from '#src/modules/venues/venue-response.js';
import { getVenueContract } from './get-venue-contract.js';
import type { GetVenueService } from './get-venue-service.js';

export function getVenueController(getVenue: GetVenueService, features: VenueFeatures) {
  return handlerFor(getVenueContract, ({ venue, role }) => {
    const venueResponse = toVenue(getVenue(venue), features, role);
    return Promise.resolve(reply(venueResponse));
  });
}
