import { appManifestSchema, staffAppPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getAppManifestContract = contract({
  method: 'get',
  path: '/api/staff-apps/{staffMemberId}/manifest',
  access: 'public',
  summary: "Describe a Staff Member's app, so a phone can install it",
  description:
    'Needs no sign-in and holds no Staff Link: the phone keeps that itself and finds it by the Staff Member in `start_url`.',
  params: staffAppPathSchema,
  response: { status: 200, schema: appManifestSchema },
  errors: { not_found: 404 },
});
