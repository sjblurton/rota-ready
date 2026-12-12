import type { EndpointInput } from '#src/contracts/endpoint.js';
import type { archiveRoleContract } from './archive-role-contract.js';
import type { ArchiveRoleService } from './archive-role-service.js';

export function archiveRoleController(archiveRole: ArchiveRoleService) {
  return ({ venue, params }: EndpointInput<typeof archiveRoleContract>) =>
    archiveRole({ id: params.roleId, venueId: venue.id });
}
