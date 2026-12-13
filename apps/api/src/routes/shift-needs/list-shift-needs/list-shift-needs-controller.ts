import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { listShiftNeedsContract } from './list-shift-needs-contract.js';
import type { ListShiftNeedsService } from './list-shift-needs-service.js';

export function listShiftNeedsController(listShiftNeeds: ListShiftNeedsService) {
  return handlerFor(listShiftNeedsContract, async ({ department }) => reply(await listShiftNeeds(department)));
}
