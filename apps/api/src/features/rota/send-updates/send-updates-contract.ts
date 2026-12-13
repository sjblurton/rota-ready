import { departmentWeekPathSchema, sendUpdatesResultSchema, weekPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const sendUpdatesContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/send-updates',
  access: 'venueMember',
  summary: 'Send the Staff Members the changes to a published Rota',
  description:
    "Tells each Staff Member who was added to, changed on or removed from a Shift since the Rota was last published or updated. Rota Ready emails them when the Venue's plan allows it, otherwise the response lists the Staff Links and changes for the Owner to send.",
  params: departmentWeekPathSchema,
  response: { status: 200, schema: sendUpdatesResultSchema },
  errors: { not_found: 404, rota_not_published: 409 },
});

export const sendUpdatesInFirstDepartmentContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/rotas/{weekStart}/send-updates',
  access: 'venueMember',
  summary: "Send the changes to the Venue's first Department's Rota, as before Departments",
  description:
    "Kept for clients that predate Departments. It sends the updates of the Venue's first active Department's Rota.",
  params: weekPathSchema,
  response: { status: 200, schema: sendUpdatesResultSchema },
  errors: { rota_not_published: 409 },
});
