import { unavailableDatePathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const removeUnavailableDateContract = contract({
  method: 'delete',
  path: '/api/venues/{venueId}/staff-members/{staffMemberId}/unavailable-dates/{unavailableDateId}',
  access: 'venueMember',
  summary: "Remove one of an active Staff Member's Unavailable Dates",
  params: unavailableDatePathSchema,
  response: { status: 204 },
  errors: { not_found: 404 },
});
