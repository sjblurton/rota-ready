import { reportStaffLinkErrorRequestSchema, staffLinkPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const recordStaffLinkErrorContract = contract({
  method: 'post',
  path: '/api/staff-links/{token}/errors',
  access: 'staffLink',
  summary: 'Record an error from a Staff Link page',
  description:
    "Needs no sign-in: the token is the Staff Link, and it is checked before the body is read. The error is recorded against the Staff Member's Venue only: neither the token nor the Staff Member is stored, and the token is replaced with :token in the message and stack. Past a limit per Staff Member the error is dropped and the answer is still 204.",
  params: staffLinkPathSchema,
  body: reportStaffLinkErrorRequestSchema,
  response: { status: 204 },
  errors: {},
});
