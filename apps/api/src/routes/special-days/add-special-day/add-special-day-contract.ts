import { specialDayRequestSchema, specialDaySchema, venuePathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const addSpecialDayContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/special-days',
  access: 'venueMember',
  summary: 'Add a Special Day with its own opening hours',
  description:
    "Each Department in departments must be one of the Venue's active Departments. With repeatsEveryYear, followsBankHoliday needs a date that is a Bank Holiday of the Venue's area; without it, followsBankHoliday is ignored.",
  params: venuePathSchema,
  body: specialDayRequestSchema,
  response: { status: 201, schema: specialDaySchema },
  errors: { not_found: 404, special_day_taken: 409, special_day_past: 409, special_day_not_bank_holiday: 409 },
});
