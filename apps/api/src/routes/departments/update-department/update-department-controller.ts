import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { updateDepartmentContract } from './update-department-contract.js';
import type { UpdateDepartmentService } from './update-department-service.js';

export function updateDepartmentController(updateDepartment: UpdateDepartmentService) {
  return handlerFor(updateDepartmentContract, async ({ venue, params, body }) => {
    const result = await updateDepartment({ id: params.departmentId, venueId: venue.id }, body);
    return result.ok ? reply(result.department) : result;
  });
}
