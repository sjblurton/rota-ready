import { errorGroupDetailSchema, errorGroupPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getErrorContract = contract({
  method: 'get',
  path: '/api/operator/errors/{groupId}',
  access: 'operator',
  summary: 'Get an error group with its latest stack and its last occurrences',
  params: errorGroupPathSchema,
  response: { status: 200, schema: errorGroupDetailSchema },
  errors: { not_found: 404 },
});
