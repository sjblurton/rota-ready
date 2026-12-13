import type { Clock } from '#src/lib/clock.js';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import type { DepartmentService } from '#src/features/departments/department-service.js';
import { departmentOfVenue } from '#src/features/departments/require-department.js';
import { shiftRefusal, toSavedShift } from '#src/features/rota/shift-response.js';
import { editShiftContract, editShiftInFirstDepartmentContract } from './edit-shift-contract.js';
import type { EditShiftService } from './edit-shift-service.js';

export function editShiftController(editShift: EditShiftService, departments: DepartmentService, clock: Clock) {
  async function edited(...input: Parameters<EditShiftService>) {
    const result = await editShift(...input);
    return result.ok ? reply(toSavedShift(result.shift, result.rotaStatus, clock.now())) : shiftRefusal(result);
  }

  return {
    inDepartment: handlerFor(editShiftContract, async ({ venue, params, body }) => {
      const found = await departmentOfVenue(
        departments,
        { venue, departmentId: params.departmentId },
        { archived: 'refused' },
      );
      return found.ok ? edited(venue, found.department, params.weekStart, params.shiftId, body) : found;
    }),
    inFirstDepartment: handlerFor(editShiftInFirstDepartmentContract, async ({ venue, params, body }) =>
      edited(venue, await departments.firstDepartmentOf(venue.id), params.weekStart, params.shiftId, body),
    ),
  };
}
