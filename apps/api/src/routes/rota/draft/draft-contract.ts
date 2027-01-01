import { departmentWeekPathSchema, draftBodySchema, draftEventSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const draftContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/draft',
  access: 'venueOwner',
  summary: "Draft a Department's Week with AI",
  description:
    "Streams `shift` events as the AI adds Shifts to a Draft Week that has not started, and `skipped` events, with every reason as a code, for a proposal that is not saved, then `done`, with the AI's final reply as plain text (`null` when it gave none), or `error` with a `code` if the draft fails partway. Each Shift is checked and saved on its own, so Shifts already saved stay if the request is stopped or fails. Answers 503 `draft_unavailable` unless Draft with AI is switched on for the server and the Venue. Before streaming it answers 409 `draft_needs_cover` when the Department has no Shift Needs and no Published Week with Shifts, 409 `draft_in_progress` while another draft of the same Week and Department runs, and 429 `draft_rate_limited` when the Venue has used its drafts this calendar month or the User has started too many in 10 minutes. `retry: true` carries on the User's last stopped or failed draft of the Week, which does not use up a monthly draft but does count towards the 10-minute limit. A draft ends with `stopped_early`, which carries no reply, when the AI proposes more Shifts than the limit allows; the Shifts already saved stay. `GET shift-need-shortfalls` on the same Week says which Shift Needs are still short.",
  params: departmentWeekPathSchema,
  records: ['activeDepartmentInPath'],
  body: draftBodySchema,
  response: { status: 200, events: draftEventSchema },
  errors: {
    not_found: 404,
    draft_unavailable: 503,
    rota_already_published: 409,
    shift_started: 409,
    draft_needs_cover: 409,
    draft_in_progress: 409,
    draft_rate_limited: 429,
  },
});
