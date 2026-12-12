import { unavailableEveryWeekSchema } from '@rota-ready/shared';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { ListUnavailableEveryWeekService } from './list-unavailable-every-week-service.js';

export function listUnavailableEveryWeekController(
  listUnavailableEveryWeek: ListUnavailableEveryWeekService,
): VenueRequestHandler<object> {
  return async (_req, res) => {
    const list = await listUnavailableEveryWeek(res.locals.venue.id);
    res.json(list.map((entry) => unavailableEveryWeekSchema.parse(entry)));
  };
}
