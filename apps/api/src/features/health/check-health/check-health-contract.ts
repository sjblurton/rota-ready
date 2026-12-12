import { healthResponseSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const checkHealthContract = contract({
  method: 'get',
  path: '/api/health',
  access: 'public',
  summary: 'Check that the API is up and can reach the database',
  description: 'Reports the database as down when it fails or takes longer than a second to answer.',
  response: { status: 200, schema: healthResponseSchema },
  errors: {},
});
