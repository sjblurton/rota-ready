import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { listRolesContract } from './list-roles-contract.js';
import type { ListRolesService } from './list-roles-service.js';

export function listRolesController(listRoles: ListRolesService) {
  return handlerFor(listRolesContract, async ({ venue }) => reply(await listRoles(venue.id)));
}
