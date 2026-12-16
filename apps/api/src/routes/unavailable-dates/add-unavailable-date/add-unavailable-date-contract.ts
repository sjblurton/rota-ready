import { addedUnavailableDateSchema, staffMemberPathSchema, unavailableDateRequestSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const addUnavailableDateContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/staff-members/{staffMemberId}/unavailable-dates',
  access: 'venueMember',
  summary: 'Mark a Staff Member unavailable from a first date to a last date',
  description:
    "Without a lastDate, it covers firstDate alone. Responds with the new Unavailable Date and the Staff Member's Shifts that clash with it and haven't ended.",
  params: staffMemberPathSchema,
  records: ['activeStaffMemberInPath'],
  body: unavailableDateRequestSchema,
  response: { status: 201, schema: addedUnavailableDateSchema },
  errors: { not_found: 404 },
});
