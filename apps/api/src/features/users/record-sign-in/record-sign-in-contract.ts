import { currentUserSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const recordSignInContract = contract({
  method: 'put',
  path: '/api/me',
  access: 'identity',
  summary: 'Get the signed-in User, creating them on their first call',
  description: "Every call copies the access token's email to the User, so it follows a change in Supabase Auth.",
  response: { status: 200, schema: currentUserSchema },
  errors: {},
});
