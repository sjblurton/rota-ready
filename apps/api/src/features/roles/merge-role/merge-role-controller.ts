import { reply, type EndpointInput } from '#src/contracts/endpoint.js';
import type { mergeRoleContract } from './merge-role-contract.js';
import type { MergeRoleService } from './merge-role-service.js';

export function mergeRoleController(mergeRole: MergeRoleService) {
  return async ({ venue, params, body }: EndpointInput<typeof mergeRoleContract>) => {
    const result = await mergeRole({ id: params.roleId, venueId: venue.id }, body);
    return result.ok ? reply(result.role) : result;
  };
}
