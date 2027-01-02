import { departmentStaffMemberPathSchema, recentShiftTimesSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getRecentShiftTimesContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/departments/{departmentId}/staff-members/{staffMemberId}/recent-shift-times',
  access: 'departmentEditor',
  summary: 'List the Shift times to offer when adding a Shift for a Staff Member',
  description:
    "Their two set times used most recently in the Department, and the start to offer until close. A Staff Member with no Shifts there gets the Department's two most used times, with own false.",
  params: departmentStaffMemberPathSchema,
  records: ['activeDepartmentInPath', 'activeStaffMemberInPath'],
  response: { status: 200, schema: recentShiftTimesSchema },
  errors: { not_found: 404 },
});
