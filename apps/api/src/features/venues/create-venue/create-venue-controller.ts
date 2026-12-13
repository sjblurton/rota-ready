import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toVenue, type CanAskAboutThisWeek } from '#src/features/venues/venue-response.js';
import { createVenueContract } from './create-venue-contract.js';
import type { CreateVenueService } from './create-venue-service.js';

export function createVenueController(createVenue: CreateVenueService, canAskAboutThisWeek: CanAskAboutThisWeek) {
  return handlerFor(createVenueContract, async ({ user, body }) => {
    const result = await createVenue(user.id, body);
    return result.ok ? reply(toVenue(result.venue, canAskAboutThisWeek)) : result;
  });
}
