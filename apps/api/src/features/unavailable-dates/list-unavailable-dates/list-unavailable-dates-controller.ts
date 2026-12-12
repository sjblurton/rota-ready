import { unavailableDateSchema } from '@rota-ready/shared';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { ListUnavailableDatesService } from './list-unavailable-dates-service.js';

export function listUnavailableDatesController(
  listUnavailableDates: ListUnavailableDatesService,
): VenueRequestHandler<object> {
  return async (_req, res) => {
    const list = await listUnavailableDates(res.locals.venue.id);
    res.json(list.map((unavailableDate) => unavailableDateSchema.parse(unavailableDate)));
  };
}
