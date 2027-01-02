import { memberRole } from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { listRolesContract } from './list-roles-contract.js';
import type { ListRolesService } from './list-roles-service.js';

export function listRolesController(listRoles: ListRolesService) {
  return handlerFor(listRolesContract, async ({ venue, role, userId }) => {
    const managerUserId = role === memberRole.manager ? userId : null;
    return reply(await listRoles({ venueId: venue.id, managerUserId }));
  });
}
