import {
  addedUnavailableEveryWeekSchema,
  staffMemberPathSchema,
  unavailableEveryWeekRequestSchema,
} from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const addUnavailableEveryWeekContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/staff-members/{staffMemberId}/unavailable-every-week',
  access: 'venueMember',
  summary: 'Mark a Staff Member unavailable on some days and times every week',
  description: "Responds with the new entry and the Staff Member's Shifts that clash with it and haven't ended.",
  params: staffMemberPathSchema,
  records: ['activeStaffMemberInPath'],
  body: unavailableEveryWeekRequestSchema,
  response: { status: 201, schema: addedUnavailableEveryWeekSchema },
  errors: { not_found: 404 },
});
