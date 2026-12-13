import { rotaRowSchema } from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import type { DepartmentService } from '#src/features/departments/department-service.js';
import { departmentOfVenue } from '#src/features/departments/require-department.js';
import { addRowContract, addRowInFirstDepartmentContract } from './add-row-contract.js';
import type { AddRowService } from './add-row-service.js';

export function addRowController(addRow: AddRowService, departments: DepartmentService) {
  async function added(...input: Parameters<AddRowService>) {
    const [, , , row] = input;
    const result = await addRow(...input);
    return result.ok ? reply(rotaRowSchema.parse(row)) : result;
  }

  return {
    inDepartment: handlerFor(addRowContract, async ({ venue, params, body }) => {
      const found = await departmentOfVenue(
        departments,
        { venue, departmentId: params.departmentId },
        { archived: 'refused' },
      );
      return found.ok ? added(venue, found.department, params.weekStart, body) : found;
    }),
    inFirstDepartment: handlerFor(addRowInFirstDepartmentContract, async ({ venue, params, body }) =>
      added(venue, await departments.firstDepartmentOf(venue.id), params.weekStart, body),
    ),
  };
}
