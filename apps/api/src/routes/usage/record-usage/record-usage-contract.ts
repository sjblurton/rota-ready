import { recordUsageRequestSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const recordUsageContract = contract({
  method: 'post',
  path: '/api/usage',
  access: 'user',
  summary: 'Record a page view or a named event from a signed-in page of the web app',
  description:
    'A page view carries the screen as its route pattern. A named event must be on the closed list in the shared package. A Venue the User is not a member of gets a 404.',
  body: recordUsageRequestSchema,
  response: { status: 204 },
  errors: { not_found: 404 },
});
