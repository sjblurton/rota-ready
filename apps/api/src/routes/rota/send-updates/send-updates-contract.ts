import { departmentWeekPathSchema, sendUpdatesResultSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const sendUpdatesContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/send-updates',
  access: 'venueOwner',
  summary: 'Send the Staff Members the changes to a published Rota',
  description:
    "Tells each Staff Member who was added to, changed on or removed from a Shift since the Rota was last published or updated. Rota Ready emails them when the Venue's plan allows it, otherwise the Owner tells them. The response lists each Staff Member with their Staff Link token, phone number and changes.",
  params: departmentWeekPathSchema,
  records: ['activeDepartmentInPath'],
  response: { status: 200, schema: sendUpdatesResultSchema },
  errors: { not_found: 404, rota_not_published: 409 },
});
