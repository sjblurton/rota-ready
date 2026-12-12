import { specialDaySchema } from '@rota-ready/shared';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { ListSpecialDaysService } from './list-special-days-service.js';

export function listSpecialDaysController(listSpecialDays: ListSpecialDaysService): VenueRequestHandler<object> {
  return async (_req, res) => {
    const list = await listSpecialDays(res.locals.venue);
    res.json(list.map((specialDay) => specialDaySchema.parse(specialDay)));
  };
}
