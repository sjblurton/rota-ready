import { handlerFor } from '#src/contracts/endpoint.js';
import { archiveDepartmentContract } from './archive-department-contract.js';
import type { ArchiveDepartmentService } from './archive-department-service.js';

export function archiveDepartmentController(archiveDepartment: ArchiveDepartmentService) {
  return handlerFor(archiveDepartmentContract, ({ venue, params }) =>
    archiveDepartment({ id: params.departmentId, venueId: venue.id }),
  );
}
