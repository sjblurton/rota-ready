import { reply, type EndpointInput } from '#src/contracts/endpoint.js';
import type { listRolesContract } from './list-roles-contract.js';
import type { ListRolesService } from './list-roles-service.js';

export function listRolesController(listRoles: ListRolesService) {
  return async ({ venue }: EndpointInput<typeof listRolesContract>) => reply(await listRoles(venue.id));
}
