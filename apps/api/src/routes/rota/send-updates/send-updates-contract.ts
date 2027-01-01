import {
  departmentWeekPathSchema,
  seenShiftsRequestSchema,
  sendUpdatesResultSchema,
  managerSendUpdatesResultSchema,
} from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const sendUpdatesContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/send-updates',
  access: 'departmentEditor',
  summary: 'Send the Staff Members the changes to a published Rota',
  description:
    "Tells each Staff Member who was added to, changed on or removed from a Shift since the Rota was last published or updated. Rota Ready emails them when the Venue's plan allows it, otherwise the Owner tells them. The response lists each Staff Member with their Staff Link token, phone number and changes. The body carries the Shifts the person saw: when a Shift has been added, changed or deleted since, nothing is sent and the refusal is shift_out_of_date. With no body nothing is checked. A Manager gets no phone number or Staff Link token: sending those stays with the Owner.",
  params: departmentWeekPathSchema,
  records: ['activeDepartmentInPath'],
  body: seenShiftsRequestSchema.optional(),
  response: { status: 200, schema: sendUpdatesResultSchema, managerSchema: managerSendUpdatesResultSchema },
  errors: { not_found: 404, rota_not_published: 409, shift_out_of_date: 409 },
});
