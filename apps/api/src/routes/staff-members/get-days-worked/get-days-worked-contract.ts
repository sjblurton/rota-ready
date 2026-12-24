import { daysWorkedSchema, staffMemberWeekPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getDaysWorkedContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/staff-members/{staffMemberId}/days-worked/{weekStart}',
  access: 'venueEditor',
  summary: 'Get the weekends and Bank Holidays an active Staff Member worked, around a Week',
  description:
    'The Saturday and Sunday of the Week and of the four before it, and the Venue\'s Bank Holidays plus Christmas Eve and New Year\'s Eve: those in the Week first, with last year\'s answer, then the six most recent before it. A day is "worked" when a Shift in a Published Rota, in any Department, that staff were last told is theirs (the `notified*` fields) and have not asked for cover on, "working" when that day has not passed. A Shift still counts as asked for after its request closed because it started, and so does a Declined one. It is "off" when they are on a Published Rota of that Week without such a Shift, and "no_record" otherwise. Only the Owner and a Manager with Can edit on a Department may ask; a Manager with Can view or No access gets a 403, and a Manager gets a 404 for a Staff Member who neither works a Role of a Department they can edit nor is on a Rota of one.',
  params: staffMemberWeekPathSchema,
  response: { status: 200, schema: daysWorkedSchema },
  errors: { not_found: 404 },
});
