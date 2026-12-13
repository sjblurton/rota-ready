import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toVenue, type CanAskAboutThisWeek } from '#src/features/venues/venue-response.js';
import { getVenueContract } from './get-venue-contract.js';
import type { GetVenueService } from './get-venue-service.js';

export function getVenueController(getVenue: GetVenueService, canAskAboutThisWeek: CanAskAboutThisWeek) {
  return handlerFor(getVenueContract, ({ venue }) =>
    Promise.resolve(reply(toVenue(getVenue(venue), canAskAboutThisWeek))),
  );
}
