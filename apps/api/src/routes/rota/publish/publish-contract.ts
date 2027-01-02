import {
  departmentWeekPathSchema,
  publishResultSchema,
  seenShiftsRequestSchema,
  managerPublishResultSchema,
} from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const publishContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/publish',
  access: 'departmentEditor',
  summary: "Publish a Department's Rota for a Week",
  description:
    "Marks every Shift as told and notifies the Staff Members on the Rota: Rota Ready emails their Staff Links when the Venue's plan allows it, otherwise the Owner sends them. The response lists each Staff Member with their Staff Link token and phone number. The body carries the Shifts the person saw: when a Shift has been added, changed or deleted since, nothing is published and the refusal is shift_out_of_date. With no body nothing is checked. A Manager gets no phone number or Staff Link token: sending those stays with the Owner.",
  params: departmentWeekPathSchema,
  records: ['activeDepartmentInPath'],
  body: seenShiftsRequestSchema.optional(),
  response: { status: 200, schema: publishResultSchema, managerSchema: managerPublishResultSchema },
  errors: { not_found: 404, rota_already_published: 409, rota_has_no_shifts: 409, shift_out_of_date: 409 },
});
