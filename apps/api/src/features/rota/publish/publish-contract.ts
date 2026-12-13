import { departmentWeekPathSchema, publishResultSchema, weekPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const publishContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/publish',
  access: 'venueMember',
  summary: "Publish a Department's Rota for a Week",
  description:
    "Marks every Shift as told and notifies the Staff Members on the Rota: Rota Ready emails their Staff Links when the Venue's plan allows it, otherwise the response lists the Staff Links for the Owner to send.",
  params: departmentWeekPathSchema,
  response: { status: 200, schema: publishResultSchema },
  errors: { not_found: 404, rota_already_published: 409 },
});

export const publishInFirstDepartmentContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/rotas/{weekStart}/publish',
  access: 'venueMember',
  summary: "Publish the Venue's first Department's Rota for a Week, as before Departments",
  description:
    "Kept for clients that predate Departments. It publishes the Rota of the Venue's first active Department.",
  params: weekPathSchema,
  response: { status: 200, schema: publishResultSchema },
  errors: { rota_already_published: 409 },
});
