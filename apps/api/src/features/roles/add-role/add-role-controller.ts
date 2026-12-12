import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { addRoleContract } from './add-role-contract.js';
import type { AddRoleService } from './add-role-service.js';

export function addRoleController(addRole: AddRoleService) {
  return handlerFor(addRoleContract, async ({ venue, body }) => {
    const result = await addRole(venue.id, body);
    return result.ok ? reply(result.role) : result;
  });
}
