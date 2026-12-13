import { handlerFor } from '#src/contracts/endpoint.js';
import type { DepartmentService } from '#src/features/departments/department-service.js';
import { departmentOfVenue } from '#src/features/departments/require-department.js';
import { removeRowContract, removeRowInFirstDepartmentContract } from './remove-row-contract.js';
import type { RemoveRowService } from './remove-row-service.js';

export function removeRowController(removeRow: RemoveRowService, departments: DepartmentService) {
  return {
    inDepartment: handlerFor(removeRowContract, async ({ venue, params }) => {
      const found = await departmentOfVenue(
        departments,
        { venue, departmentId: params.departmentId },
        { archived: 'refused' },
      );
      return found.ok ? removeRow(venue, found.department, params.weekStart, params.staffMemberId) : found;
    }),
    inFirstDepartment: handlerFor(removeRowInFirstDepartmentContract, async ({ venue, params }) =>
      removeRow(venue, await departments.firstDepartmentOf(venue.id), params.weekStart, params.staffMemberId),
    ),
  };
}
