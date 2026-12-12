import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toVenue, type CanAskAboutThisWeek } from '#src/features/venues/venue-response.js';
import { renameVenueContract } from './rename-venue-contract.js';
import type { RenameVenueService } from './rename-venue-service.js';

export function renameVenueController(renameVenue: RenameVenueService, canAskAboutThisWeek: CanAskAboutThisWeek) {
  return handlerFor(renameVenueContract, async ({ venue, body }) =>
    reply(toVenue(await renameVenue(venue.id, body), canAskAboutThisWeek)),
  );
}
