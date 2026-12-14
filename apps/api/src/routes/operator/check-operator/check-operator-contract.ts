import { operatorSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const checkOperatorContract = contract({
  method: 'get',
  path: '/api/operator',
  access: 'operator',
  summary: 'Check that the signed-in User is the Operator',
  response: { status: 200, schema: operatorSchema },
  errors: {},
});
