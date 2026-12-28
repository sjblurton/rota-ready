import { departmentWeekPathSchema, publishResultSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const publishContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/publish',
  access: 'venueOwner',
  summary: "Publish a Department's Rota for a Week",
  description:
    "Marks every Shift as told and notifies the Staff Members on the Rota: Rota Ready emails their Staff Links when the Venue's plan allows it, otherwise the Owner sends them. The response lists each Staff Member with their Staff Link token and phone number.",
  params: departmentWeekPathSchema,
  records: ['activeDepartmentInPath'],
  response: { status: 200, schema: publishResultSchema },
  errors: { not_found: 404, rota_already_published: 409, rota_has_no_shifts: 409 },
});
