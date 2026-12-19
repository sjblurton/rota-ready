import { memberRole } from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toVenue, type VenueFeatures } from '#src/modules/venues/venue-response.js';
import { createVenueContract } from './create-venue-contract.js';
import type { CreateVenueService } from './create-venue-service.js';

export function createVenueController(createVenue: CreateVenueService, features: VenueFeatures) {
  return handlerFor(createVenueContract, async ({ user, body }) => {
    const result = await createVenue(user.id, body);
    return result.ok ? reply(toVenue(result.venue, features, memberRole.owner)) : result;
  });
}
