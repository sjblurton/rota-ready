import { staffAppPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getAppIconContract = contract({
  method: 'get',
  path: '/api/staff-apps/{staffMemberId}/icon',
  access: 'public',
  summary: "Draw the icon of a Staff Member's app",
  params: staffAppPathSchema,
  response: { status: 200, contentType: 'image/svg+xml' },
  errors: { not_found: 404 },
});
