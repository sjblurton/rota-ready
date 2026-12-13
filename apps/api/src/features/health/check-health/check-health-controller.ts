import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { checkHealthContract } from './check-health-contract.js';
import type { CheckHealthService } from './check-health-service.js';

export function checkHealthController(checkHealth: CheckHealthService) {
  return handlerFor(checkHealthContract, async () => reply(await checkHealth()));
}
