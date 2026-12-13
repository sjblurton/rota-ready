import { handlerFor } from '#src/contracts/endpoint.js';
import { archiveRoleContract } from './archive-role-contract.js';
import type { ArchiveRoleService } from './archive-role-service.js';

export function archiveRoleController(archiveRole: ArchiveRoleService) {
  return handlerFor(archiveRoleContract, ({ venue, params }) => archiveRole({ id: params.roleId, venueId: venue.id }));
}
