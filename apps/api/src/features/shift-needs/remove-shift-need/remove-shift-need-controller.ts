import { handlerFor } from '#src/contracts/endpoint.js';
import type { DepartmentService } from '#src/features/departments/department-service.js';
import { departmentIfPlanHasShiftNeeds } from '#src/features/shift-needs/shift-need-department.js';
import { removeShiftNeedContract } from './remove-shift-need-contract.js';
import type { RemoveShiftNeedService } from './remove-shift-need-service.js';

export function removeShiftNeedController(removeShiftNeed: RemoveShiftNeedService, departments: DepartmentService) {
  return handlerFor(removeShiftNeedContract, async ({ venue, params }) => {
    const found = await departmentIfPlanHasShiftNeeds(
      departments,
      { venue, departmentId: params.departmentId },
      { archived: 'refused' },
    );
    return found.ok ? removeShiftNeed({ id: params.shiftNeedId, department: found.department }) : found;
  });
}
