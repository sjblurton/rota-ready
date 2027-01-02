import {
  departmentWeekPathSchema,
  shiftDaysRequestSchema,
  shiftDaysSchema,
  managerShiftDaysSchema,
} from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const addShiftDaysContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/shift-days',
  access: 'departmentEditor',
  summary: "Add the same Shift to several days of a Department's Rota",
  description:
    'Each entry is one day, for one Staff Member in one Role. All the days are checked, then those that can take the Shift are added in one transaction, so either all of them are saved or none. A day that overlaps another Shift, or is Until Close with no close to end at, is listed under `refused` and does not stop the others. A day that already has this very Shift (same times, Role and notes) is listed under `added` and not added again, so a request can be sent again when its answer was lost.',
  params: departmentWeekPathSchema,
  records: ['activeDepartmentInPath'],
  body: shiftDaysRequestSchema,
  response: { status: 201, schema: shiftDaysSchema, managerSchema: managerShiftDaysSchema },
  errors: { not_found: 404, invalid_request: 400 },
});
