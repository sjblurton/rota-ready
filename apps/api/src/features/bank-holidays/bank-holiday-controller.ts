import { bankHolidayAreaRequestSchema, bankHolidaysSchema } from '@rota-ready/shared';
import { parseBody } from '#src/lib/http-errors.js';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { BankHolidayService } from './bank-holiday-service.js';

export function bankHolidayController(bankHolidays: BankHolidayService) {
  const getBankHolidays: VenueRequestHandler<object> = async (_req, res) => {
    res.json(bankHolidaysSchema.parse(await bankHolidays.shownTo(res.locals.venue)));
  };

  const setBankHolidayArea: VenueRequestHandler<object> = async (req, res) => {
    const request = parseBody(bankHolidayAreaRequestSchema, req.body, res);
    if (!request) return;
    res.json(bankHolidaysSchema.parse(await bankHolidays.setArea(res.locals.venue, request.area)));
  };

  return { getBankHolidays, setBankHolidayArea };
}
