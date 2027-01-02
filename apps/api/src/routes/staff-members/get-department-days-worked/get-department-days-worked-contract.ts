import { departmentDaysWorkedSchema, departmentStaffMemberWeekPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getDepartmentDaysWorkedContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/departments/{departmentId}/staff-members/{staffMemberId}/days-worked/{weekStart}',
  access: 'venueEditor',
  summary: 'Get the weekends and Bank Holidays an active Staff Member worked, around a Week',
  description:
    'The weekends are those Compare shows for this Department and Week, newest first: the Week and the three before, leaving out Weeks before the Department\'s first Rota, Drafts included, with the same states. isDraft says whether this Department\'s Rota for that Week is a Draft. Then the big days: Christmas Eve, Christmas Day, Boxing Day, New Year\'s Eve and New Year\'s Day on their own dates, and the Venue\'s other Bank Holidays, those moved off a weekend included. Those in the Week come first, with last year\'s answer ("no_record" where there is no day a year before to look at), then the six most recent before it. Such a day is "worked" when a Shift in a Published Rota, in any Department, has not been asked for cover on since staff were last told of it, "working" when that day has not passed, "off" when they are on a Published Rota of that Week without such a Shift, and "no_record" otherwise. A Manager without access to every Department gets no big days. Only the Owner and a Manager with Can edit on this Department may ask; a Manager with Can view or No access on it gets a 404, and so does a Manager for a Staff Member who neither works a Role of a Department they can edit nor is on a Rota of one.',
  params: departmentStaffMemberWeekPathSchema,
  records: ['activeDepartmentInPath'],
  response: { status: 200, schema: departmentDaysWorkedSchema },
  errors: { not_found: 404 },
});
