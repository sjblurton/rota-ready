import { reply, type EndpointInput } from '#src/contracts/endpoint.js';
import type { moveRoleContract } from './move-role-contract.js';
import type { MoveRoleService } from './move-role-service.js';

export function moveRoleController(moveRole: MoveRoleService) {
  return async ({ venue, params, body }: EndpointInput<typeof moveRoleContract>) => {
    const result = await moveRole({ id: params.roleId, venueId: venue.id }, body);
    return result.ok ? reply(result.role) : result;
  };
}
