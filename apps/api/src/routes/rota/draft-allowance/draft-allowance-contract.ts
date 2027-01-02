import { departmentWeekPathSchema, draftAllowanceSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const draftAllowanceContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/draft',
  access: 'departmentEditor',
  summary: 'How many drafts with AI the Venue has left this month, and whether a Department can start one',
  description:
    "Counts the Venue's drafts in the calendar month in its time zone. A Retry that finishes an interrupted draft is not counted. `needsCover` is true when the Department has no Shift Needs and no Published Week with Shifts, so the AI would not know what cover it needs. Answers 503 `draft_unavailable` unless Draft with AI is switched on for the server and the Venue.",
  params: departmentWeekPathSchema,
  records: ['activeDepartmentInPath'],
  response: { status: 200, schema: draftAllowanceSchema },
  errors: { not_found: 404, draft_unavailable: 503 },
});
