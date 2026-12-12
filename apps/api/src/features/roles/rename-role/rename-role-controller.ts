import { reply, type EndpointInput } from '#src/contracts/endpoint.js';
import type { renameRoleContract } from './rename-role-contract.js';
import type { RenameRoleService } from './rename-role-service.js';

export function renameRoleController(renameRole: RenameRoleService) {
  return async ({ venue, params, body }: EndpointInput<typeof renameRoleContract>) => {
    const result = await renameRole({ id: params.roleId, venueId: venue.id }, body);
    return result.ok ? reply(result.role) : result;
  };
}
