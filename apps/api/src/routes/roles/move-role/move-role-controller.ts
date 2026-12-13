import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { moveRoleContract } from './move-role-contract.js';
import type { MoveRoleService } from './move-role-service.js';

export function moveRoleController(moveRole: MoveRoleService) {
  return handlerFor(moveRoleContract, async ({ venue, params, body }) => {
    const result = await moveRole({ id: params.roleId, venueId: venue.id }, body);
    return result.ok ? reply(result.role) : result;
  });
}
