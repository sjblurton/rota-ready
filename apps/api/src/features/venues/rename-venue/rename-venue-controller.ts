import { renameVenueRequestSchema } from '@rota-ready/shared';
import { parseBody } from '#src/lib/http-errors.js';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import { toVenue, type CanAskAboutThisWeek } from '#src/features/venues/venue-response.js';
import type { RenameVenueService } from './rename-venue-service.js';

export function renameVenueController(
  renameVenue: RenameVenueService,
  canAskAboutThisWeek: CanAskAboutThisWeek,
): VenueRequestHandler {
  return async (req, res) => {
    const body = parseBody(renameVenueRequestSchema, req.body, res);
    if (!body) return;
    res.json(toVenue(await renameVenue(res.locals.venue.id, body), canAskAboutThisWeek));
  };
}
