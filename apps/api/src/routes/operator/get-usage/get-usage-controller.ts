import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { getUsageContract } from './get-usage-contract.js';
import type { GetUsageService } from './get-usage-service.js';

export function getUsageController(getUsage: GetUsageService) {
  return handlerFor(getUsageContract, async () => reply(await getUsage()));
}
