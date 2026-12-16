import { departmentPathSchema, openingHoursSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getOpeningHoursContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/departments/{departmentId}/opening-hours',
  access: 'venueMember',
  summary: "Get a Department's Opening Hours for each weekday",
  description: 'An archived Department can still be read.',
  params: departmentPathSchema,
  records: ['departmentInPathEvenIfArchived'],
  response: { status: 200, schema: openingHoursSchema },
  errors: { not_found: 404 },
});
