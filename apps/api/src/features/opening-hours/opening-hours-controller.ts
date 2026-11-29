import { openingHoursRequestSchema, openingHoursSchema } from '@rota-ready/shared';
import { parseBody } from '#src/lib/http-errors.js';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { OpeningHoursService } from './opening-hours-service.js';

export function openingHoursController(openingHours: OpeningHoursService) {
  const getOpeningHours: VenueRequestHandler<object> = async (_req, res) => {
    res.json(openingHoursSchema.parse(await openingHours.get(res.locals.venue.id)));
  };

  const setOpeningHours: VenueRequestHandler<object> = async (req, res) => {
    const request = parseBody(openingHoursRequestSchema, req.body, res);
    if (!request) return;
    res.json(openingHoursSchema.parse(await openingHours.set(res.locals.venue.id, request)));
  };

  return { getOpeningHours, setOpeningHours };
}
