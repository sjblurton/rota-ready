import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import { toVenue, type CanAskAboutThisWeek } from '#src/features/venues/venue-response.js';
import type { GetVenueService } from './get-venue-service.js';

export function getVenueController(
  getVenue: GetVenueService,
  canAskAboutThisWeek: CanAskAboutThisWeek,
): VenueRequestHandler {
  return (_req, res) => {
    res.json(toVenue(getVenue(res.locals.venue), canAskAboutThisWeek));
  };
}
