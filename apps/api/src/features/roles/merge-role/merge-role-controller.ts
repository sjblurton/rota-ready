import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { mergeRoleContract } from './merge-role-contract.js';
import type { MergeRoleService } from './merge-role-service.js';

export function mergeRoleController(mergeRole: MergeRoleService) {
  return handlerFor(mergeRoleContract, async ({ venue, params, body }) => {
    const result = await mergeRole({ id: params.roleId, venueId: venue.id }, body);
    return result.ok ? reply(result.role) : result;
  });
}
