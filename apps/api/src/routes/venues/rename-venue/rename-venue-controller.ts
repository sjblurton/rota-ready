import { memberRole } from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toVenue, type VenueFeatures } from '#src/modules/venues/venue-response.js';
import { renameVenueContract } from './rename-venue-contract.js';
import type { RenameVenueService } from './rename-venue-service.js';

export function renameVenueController(renameVenue: RenameVenueService, features: VenueFeatures) {
  return handlerFor(renameVenueContract, async ({ venue, body }) =>
    reply(toVenue(await renameVenue(venue.id, body), features, memberRole.owner)),
  );
}
