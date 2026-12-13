import { handlerFor, reply } from '#src/contracts/endpoint.js';
import type { DepartmentService } from '#src/features/departments/department-service.js';
import { departmentIfPlanHasShiftNeeds } from '#src/features/shift-needs/shift-need-department.js';
import { addShiftNeedContract } from './add-shift-need-contract.js';
import type { AddShiftNeedService } from './add-shift-need-service.js';

export function addShiftNeedController(addShiftNeed: AddShiftNeedService, departments: DepartmentService) {
  return handlerFor(addShiftNeedContract, async ({ venue, params, body }) => {
    const found = await departmentIfPlanHasShiftNeeds(
      departments,
      { venue, departmentId: params.departmentId },
      { archived: 'refused' },
    );
    if (!found.ok) return found;
    const result = await addShiftNeed(found.department, body);
    return result.ok ? reply(result.shiftNeed) : result;
  });
}
