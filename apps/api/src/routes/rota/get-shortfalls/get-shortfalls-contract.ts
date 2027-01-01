import { departmentWeekPathSchema, shiftNeedShortfallListSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getShortfallsContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/shift-need-shortfalls',
  access: 'venueOwner',
  summary: "Which of a Department's Shift Needs are still short in a Week",
  description:
    "Lists each Shift Need that the Week's Shifts don't meet, in day and start order, with its Role, date, times and how many people short. `startTime` is the Department's opening time on that date for a From opening Shift Need, and `endTime` is `null` for Until Close. A day the Department is closed is left out. Draft with AI shows this list when a draft ends.",
  params: departmentWeekPathSchema,
  records: ['activeDepartmentInPath'],
  response: { status: 200, schema: shiftNeedShortfallListSchema },
  errors: { not_found: 404 },
});
