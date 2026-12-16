import { staffLinkPageViewRequestSchema, staffLinkPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const recordStaffLinkPageViewContract = contract({
  method: 'post',
  path: '/api/staff-links/{token}/page-views',
  access: 'staffLink',
  summary: 'Record a view of a Staff Link page',
  description:
    "Needs no sign-in: the token is the Staff Link, and it is checked before the body is read. The view is recorded against the Staff Member's Venue and the screen /s/:token only: neither the token nor the Staff Member is stored. Past a limit per Staff Member the view is dropped and the answer is still 204.",
  params: staffLinkPathSchema,
  body: staffLinkPageViewRequestSchema,
  response: { status: 204 },
  errors: {},
});
