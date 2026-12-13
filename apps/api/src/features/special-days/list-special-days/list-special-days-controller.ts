import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { listSpecialDaysContract } from './list-special-days-contract.js';
import type { ListSpecialDaysService } from './list-special-days-service.js';

export function listSpecialDaysController(listSpecialDays: ListSpecialDaysService) {
  return handlerFor(listSpecialDaysContract, async ({ venue }) => reply(await listSpecialDays(venue)));
}
