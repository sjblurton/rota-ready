import { departmentWeekPathSchema, rotaViewSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getPublishedRotaContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/departments/{departmentId}/published-rotas/{weekStart}',
  access: 'departmentViewer',
  summary: "Read a Department's Published Rota for a Week",
  description:
    'What the Owner or a Manager with Can view sees: the Shifts as staff were last told them, each with whether the Staff Member has confirmed, and the names of the Staff Members on them. For each Special Day in the Week it gives the date, the name and the Department\'s opening times where they differ from the usual week. A Week still in Draft answers with status "draft" and nothing else. It holds no phone number, email, note, Staff Link, hours or warnings, and saves nothing. The Owner can still read an archived Department. Archiving ends every Manager\'s Department Access to it, so a Manager gets a 404.',
  params: departmentWeekPathSchema,
  records: ['departmentInPathEvenIfArchived'],
  response: { status: 200, schema: rotaViewSchema },
  errors: { not_found: 404 },
});
