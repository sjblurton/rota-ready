import { specialDayPathSchema, specialDayRequestSchema, specialDaySchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const editSpecialDayContract = contract({
  method: 'put',
  path: '/api/venues/{venueId}/special-days/{specialDayId}',
  access: 'venueMember',
  summary: 'Replace an upcoming Special Day',
  description:
    'A Special Day that repeats every year and has already fallen keeps its past years as they were; the change applies from today on.',
  params: specialDayPathSchema,
  records: ['specialDayInPath'],
  body: specialDayRequestSchema,
  response: { status: 200, schema: specialDaySchema },
  errors: { not_found: 404, special_day_taken: 409, special_day_past: 409, special_day_not_bank_holiday: 409 },
});
