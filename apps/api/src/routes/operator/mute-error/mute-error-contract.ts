import { errorGroupPathSchema, errorGroupSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const muteErrorContract = contract({
  method: 'post',
  path: '/api/operator/errors/{groupId}/mute',
  access: 'operator',
  summary: 'Mute an error group',
  description: 'A muted group leaves the main list and is kept after 90 quiet days. It still counts new occurrences.',
  params: errorGroupPathSchema,
  response: { status: 200, schema: errorGroupSchema },
  errors: { not_found: 404 },
});
