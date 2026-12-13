import type { Clock } from '#src/lib/clock.js';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import type { DepartmentService } from '#src/features/departments/department-service.js';
import { departmentOfVenue } from '#src/features/departments/require-department.js';
import { shiftRefusal, toSavedShift } from '#src/features/rota/shift-response.js';
import { addShiftContract, addShiftInFirstDepartmentContract } from './add-shift-contract.js';
import type { AddShiftService } from './add-shift-service.js';

export function addShiftController(addShift: AddShiftService, departments: DepartmentService, clock: Clock) {
  async function added(...input: Parameters<AddShiftService>) {
    const result = await addShift(...input);
    return result.ok ? reply(toSavedShift(result.shift, result.rotaStatus, clock.now())) : shiftRefusal(result);
  }

  return {
    inDepartment: handlerFor(addShiftContract, async ({ venue, params, body }) => {
      const found = await departmentOfVenue(
        departments,
        { venue, departmentId: params.departmentId },
        { archived: 'refused' },
      );
      return found.ok ? added(venue, params.weekStart, body) : found;
    }),
    inFirstDepartment: handlerFor(addShiftInFirstDepartmentContract, ({ venue, params, body }) =>
      added(venue, params.weekStart, body),
    ),
  };
}
