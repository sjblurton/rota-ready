import { currentUserSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getCurrentUserContract = contract({
  method: 'get',
  path: '/api/me',
  access: 'user',
  summary: 'Get the signed-in User',
  response: { status: 200, schema: currentUserSchema },
  errors: {},
});
