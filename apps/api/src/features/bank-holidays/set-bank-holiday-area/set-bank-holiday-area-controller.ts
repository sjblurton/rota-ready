import { bankHolidayAreaRequestSchema, bankHolidaysSchema } from '@rota-ready/shared';
import { parseBody } from '#src/lib/http-errors.js';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { SetBankHolidayAreaService } from './set-bank-holiday-area-service.js';

export function setBankHolidayAreaController(setArea: SetBankHolidayAreaService): VenueRequestHandler<object> {
  return async (req, res) => {
    const request = parseBody(bankHolidayAreaRequestSchema, req.body, res);
    if (!request) return;
    res.json(bankHolidaysSchema.parse(await setArea(res.locals.venue, request.area)));
  };
}
