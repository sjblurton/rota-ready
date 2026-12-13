import { handlerFor, reply } from '#src/contracts/endpoint.js';
import type { DepartmentService } from '#src/features/departments/department-service.js';
import { departmentIfPlanHasShiftNeeds } from '#src/features/shift-needs/shift-need-department.js';
import { editShiftNeedContract } from './edit-shift-need-contract.js';
import type { EditShiftNeedService } from './edit-shift-need-service.js';

export function editShiftNeedController(editShiftNeed: EditShiftNeedService, departments: DepartmentService) {
  return handlerFor(editShiftNeedContract, async ({ venue, params, body }) => {
    const found = await departmentIfPlanHasShiftNeeds(
      departments,
      { venue, departmentId: params.departmentId },
      { archived: 'refused' },
    );
    if (!found.ok) return found;
    const result = await editShiftNeed({ id: params.shiftNeedId, department: found.department }, body);
    return result.ok ? reply(result.shiftNeed) : result;
  });
}
