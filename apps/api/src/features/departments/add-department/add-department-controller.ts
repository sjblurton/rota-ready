import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { addDepartmentContract } from './add-department-contract.js';
import type { AddDepartmentService } from './add-department-service.js';

export function addDepartmentController(addDepartment: AddDepartmentService) {
  return handlerFor(addDepartmentContract, async ({ venue, body }) => {
    const result = await addDepartment(venue.id, body);
    return result.ok ? reply(result.department) : result;
  });
}
