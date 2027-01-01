import type { Clock } from '#src/lib/clock.js';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { managerLimitOf } from '#src/modules/shifts/manager-limit.js';
import { shiftRefusal, toSavedShift } from '#src/modules/shifts/shift-response.js';
import { editShiftContract } from './edit-shift-contract.js';
import type { EditShiftService } from './edit-shift-service.js';

export function editShiftController(editShift: EditShiftService, clock: Clock) {
  async function edited(input: Parameters<EditShiftService>[0]) {
    const result = await editShift(input);
    if (result.ok) {
      return reply(toSavedShift(result.shift, result.rotaStatus, clock.now()));
    }
    if (result.code === 'shift_out_of_date') {
      return result;
    }
    return shiftRefusal(result);
  }

  return {
    inDepartment: handlerFor(editShiftContract, ({ venue, userId, role, department, params, body }) =>
      edited({
        limit: managerLimitOf({ role, department }),
        venue,
        userId,
        department,
        weekStart: params.weekStart,
        shiftId: params.shiftId,
        request: body,
        saveCheck: { version: body.version },
      }),
    ),
  };
}
