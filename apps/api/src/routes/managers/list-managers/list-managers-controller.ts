import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { listManagersContract } from './list-managers-contract.js';
import type { ListManagersService } from './list-managers-service.js';

export function listManagersController(listManagers: ListManagersService) {
  return handlerFor(listManagersContract, async ({ venue }) => reply(await listManagers(venue.id)));
}
