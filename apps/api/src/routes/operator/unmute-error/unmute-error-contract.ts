import { errorGroupPathSchema, errorGroupSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const unmuteErrorContract = contract({
  method: 'post',
  path: '/api/operator/errors/{groupId}/unmute',
  access: 'operator',
  summary: 'Unmute an error group',
  description: 'The group returns to the main list.',
  params: errorGroupPathSchema,
  response: { status: 200, schema: errorGroupSchema },
  errors: { not_found: 404 },
});
