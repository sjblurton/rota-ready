import { staffLinkPageSchema, staffLinkPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getStaffLinkPageContract = contract({
  method: 'get',
  path: '/api/staff-links/{token}',
  access: 'staffLink',
  summary: "Show a Staff Member their published Shifts that haven't ended, through their Staff Link",
  description:
    "Needs no sign-in: the token is the Staff Link. Also lists the Shifts taken off them that haven't started yet.",
  params: staffLinkPathSchema,
  response: { status: 200, schema: staffLinkPageSchema },
  errors: {},
});
