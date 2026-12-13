import { handlerFor } from '#src/contracts/endpoint.js';
import type { DepartmentService } from '#src/features/departments/department-service.js';
import { departmentOfVenue } from '#src/features/departments/require-department.js';
import { deleteShiftContract, deleteShiftInFirstDepartmentContract } from './delete-shift-contract.js';
import type { DeleteShiftService } from './delete-shift-service.js';

export function deleteShiftController(deleteShift: DeleteShiftService, departments: DepartmentService) {
  return {
    inDepartment: handlerFor(deleteShiftContract, async ({ venue, params }) => {
      const found = await departmentOfVenue(
        departments,
        { venue, departmentId: params.departmentId },
        { archived: 'refused' },
      );
      return found.ok ? deleteShift(found.department, params.weekStart, params.shiftId) : found;
    }),
    inFirstDepartment: handlerFor(deleteShiftInFirstDepartmentContract, async ({ venue, params }) =>
      deleteShift(await departments.firstDepartmentOf(venue.id), params.weekStart, params.shiftId),
    ),
  };
}
