import { unavailableEveryWeekPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const removeUnavailableEveryWeekContract = contract({
  method: 'delete',
  path: '/api/venues/{venueId}/staff-members/{staffMemberId}/unavailable-every-week/{unavailableEveryWeekId}',
  access: 'venueMember',
  summary: "Remove one of an active Staff Member's Unavailable Every Week entries",
  params: unavailableEveryWeekPathSchema,
  response: { status: 204 },
  errors: { not_found: 404 },
});
