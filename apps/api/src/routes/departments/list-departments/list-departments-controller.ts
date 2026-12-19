import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { onlyOpenTo } from '#src/modules/venues/require-venue-viewer.js';
import { listDepartmentsContract } from './list-departments-contract.js';
import type { ListDepartmentsService } from './list-departments-service.js';

export function listDepartmentsController(listDepartments: ListDepartmentsService) {
  return handlerFor(listDepartmentsContract, async (viewer) =>
    reply(onlyOpenTo(viewer, await listDepartments(viewer.venue.id), ({ id }) => id)),
  );
}
