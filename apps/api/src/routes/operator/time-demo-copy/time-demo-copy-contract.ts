import { demoTimingSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const timeDemoCopyContract = contract({
  method: 'post',
  path: '/api/operator/demo-timing',
  access: 'operator',
  summary: 'Time one copy of the demo restaurant',
  description:
    "Answers preparing while this Week's template is built, so ask again. Once it is ready, copies it, rolls the copy back and says how long the build and the copy took.",
  response: { status: 200, schema: demoTimingSchema },
  errors: {},
});
