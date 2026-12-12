import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { renameRoleContract } from './rename-role-contract.js';
import type { RenameRoleService } from './rename-role-service.js';

export function renameRoleController(renameRole: RenameRoleService) {
  return handlerFor(renameRoleContract, async ({ venue, params, body }) => {
    const result = await renameRole({ id: params.roleId, venueId: venue.id }, body);
    return result.ok ? reply(result.role) : result;
  });
}
