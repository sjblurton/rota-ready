import { handlerFor, reply } from '#src/contracts/endpoint.js';
import type { DepartmentService } from '#src/features/departments/department-service.js';
import { departmentIfPlanHasShiftNeeds } from '#src/features/shift-needs/shift-need-department.js';
import { listShiftNeedsContract } from './list-shift-needs-contract.js';
import type { ListShiftNeedsService } from './list-shift-needs-service.js';

export function listShiftNeedsController(listShiftNeeds: ListShiftNeedsService, departments: DepartmentService) {
  return handlerFor(listShiftNeedsContract, async ({ venue, params }) => {
    const found = await departmentIfPlanHasShiftNeeds(
      departments,
      { venue, departmentId: params.departmentId },
      { archived: 'readable' },
    );
    return found.ok ? reply(await listShiftNeeds(found.department)) : found;
  });
}
