import { departmentWeekPathSchema, draftEventSchema, draftRequestSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const draftContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/draft',
  access: 'venueMember',
  summary: "Draft a Department's Week with AI",
  description:
    'Streams `shift` events as the AI adds Shifts to a Draft Week that has not started, and `skipped` events, with every reason as a code, for a proposal that is not saved, then `done`, or `error` with a `code` if the draft fails partway. Each Shift is checked and saved on its own, so Shifts already saved stay if the request is stopped or fails. Answers 503 `draft_unavailable` unless Draft with AI is switched on for the server and the Venue.',
  params: departmentWeekPathSchema,
  records: ['activeDepartment'],
  body: draftRequestSchema,
  response: { status: 200, events: draftEventSchema },
  errors: { not_found: 404, draft_unavailable: 503, rota_already_published: 409, shift_started: 409 },
});
