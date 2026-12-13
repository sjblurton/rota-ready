import { specialDayPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const removeSpecialDayContract = contract({
  method: 'delete',
  path: '/api/venues/{venueId}/special-days/{specialDayId}',
  access: 'venueMember',
  summary: 'Remove an upcoming Special Day',
  description: 'A Special Day that repeats every year and has already fallen stops repeating, so its past years stay.',
  params: specialDayPathSchema,
  response: { status: 204 },
  errors: { not_found: 404, special_day_past: 409 },
});
