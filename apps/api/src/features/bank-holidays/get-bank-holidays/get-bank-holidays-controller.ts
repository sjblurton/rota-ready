import { bankHolidaysSchema } from '@rota-ready/shared';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { GetBankHolidaysService } from './get-bank-holidays-service.js';

export function getBankHolidaysController(getBankHolidays: GetBankHolidaysService): VenueRequestHandler<object> {
  return async (_req, res) => {
    res.json(bankHolidaysSchema.parse(await getBankHolidays(res.locals.venue)));
  };
}
