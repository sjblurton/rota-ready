import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { memberRole } from '@rota-ready/shared';
import { onlyOpenTo } from '#src/modules/venues/require-venue-viewer.js';
import type { DepartmentAccessService } from '#src/modules/department-access/department-access-service.js';
import { listDepartmentsContract } from './list-departments-contract.js';
import type { ListDepartmentsService } from './list-departments-service.js';

export function listDepartmentsController(listDepartments: ListDepartmentsService, access: DepartmentAccessService) {
  return handlerFor(listDepartmentsContract, async (viewer) => {
    const listed = onlyOpenTo(viewer, await listDepartments(viewer.venue.id), ({ id }) => id);
    if (viewer.role === memberRole.owner) {
      return reply(listed);
    }
    const editable = await access.editableDepartmentIdsOf({ userId: viewer.userId, venueId: viewer.venue.id });
    return reply(listed.map((department) => ({ ...department, canEdit: editable.includes(department.id) })));
  });
}
