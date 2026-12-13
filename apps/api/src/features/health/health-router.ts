import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Db } from '#src/lib/db.js';
import { checkHealthContract } from '#src/features/health/check-health/check-health-contract.js';
import { checkHealthController } from '#src/features/health/check-health/check-health-controller.js';
import { createCheckHealthService } from '#src/features/health/check-health/check-health-service.js';

export function healthEndpoints({ db }: { db: Db }): EndpointGroup {
  return {
    tag: 'Health',
    endpoints: [endpoint(checkHealthContract, checkHealthController(createCheckHealthService({ db })))],
  };
}
