import { reportBrowserErrorRequestSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const recordBrowserErrorContract = contract({
  method: 'post',
  path: '/api/browser-errors',
  access: 'user',
  summary: 'Record an error from a signed-in page of the web app',
  description:
    'Errors with the same message on the same screen join one group. A Venue the User is not a member of gets a 404.',
  body: reportBrowserErrorRequestSchema,
  response: { status: 204 },
  errors: { not_found: 404 },
});
