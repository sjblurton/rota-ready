import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { listDepartmentsContract } from './list-departments-contract.js';
import type { ListDepartmentsService } from './list-departments-service.js';

export function listDepartmentsController(listDepartments: ListDepartmentsService) {
  return handlerFor(listDepartmentsContract, async ({ venue }) => reply(await listDepartments(venue.id)));
}
