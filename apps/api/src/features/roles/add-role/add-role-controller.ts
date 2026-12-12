import { reply, type EndpointInput } from '#src/contracts/endpoint.js';
import type { addRoleContract } from './add-role-contract.js';
import type { AddRoleService } from './add-role-service.js';

export function addRoleController(addRole: AddRoleService) {
  return async ({ venue, body }: EndpointInput<typeof addRoleContract>) => {
    const result = await addRole(venue.id, body);
    return result.ok ? reply(result.role) : result;
  };
}
