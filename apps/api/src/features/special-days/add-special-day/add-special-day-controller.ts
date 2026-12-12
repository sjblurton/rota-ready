import { specialDayRequestSchema, specialDaySchema } from '@rota-ready/shared';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { AddSpecialDayService } from './add-special-day-service.js';

export function addSpecialDayController(addSpecialDay: AddSpecialDayService): VenueRequestHandler<object> {
  return async (req, res) => {
    const request = parseBody(specialDayRequestSchema, req.body, res);
    if (!request) return;
    const result = await addSpecialDay(res.locals.venue, request);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(201).json(specialDaySchema.parse(result.specialDay));
  };
}
