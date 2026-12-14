import { errorGroupListSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const listErrorsContract = contract({
  method: 'get',
  path: '/api/operator/errors',
  access: 'operator',
  summary: 'List the error groups, the most recently seen first',
  response: { status: 200, schema: errorGroupListSchema },
  errors: {},
});
