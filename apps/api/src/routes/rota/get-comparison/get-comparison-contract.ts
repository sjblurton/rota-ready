import { comparisonSchema, departmentWeekPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getComparisonContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/departments/{departmentId}/comparisons/{weekStart}',
  access: 'venueEditor',
  summary: "Compare the last 4 Weeks of a Department's Staff Members",
  description:
    'The Week and the three before it, leaving out Weeks before the Department\'s first Rota, and a row for each active Staff Member on one of those Rotas. Each row holds totals that count Shifts in every Department, Drafts included: minutes, late Shifts, and each Saturday and Sunday as "worked" (before today), "planned" (today or later), "off", "unavailable" (Unavailable on that date) or "not_on_rota". A late Shift ends at or after the last closing time of its Department\'s Opening Hours that day, or is Until Close. A Shift they asked for cover on is not counted. It holds no Shift, time or Role; otherDepartments names the other Departments whose Shifts are counted. Only the Owner and a Manager with Can edit on this Department may ask: a Manager with Can view or No access gets a 404.',
  params: departmentWeekPathSchema,
  records: ['activeDepartmentInPath'],
  response: { status: 200, schema: comparisonSchema },
  errors: { not_found: 404 },
});
