import type { Clock } from '#src/lib/clock.js';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { shiftRefusal, toSavedShift } from '#src/modules/shifts/shift-response.js';
import { editShiftContract } from './edit-shift-contract.js';
import type { EditShiftService } from './edit-shift-service.js';

export function editShiftController(editShift: EditShiftService, clock: Clock) {
  async function edited(input: Parameters<EditShiftService>[0]) {
    const result = await editShift(input);
    return result.ok ? reply(toSavedShift(result.shift, result.rotaStatus, clock.now())) : shiftRefusal(result);
  }

  return {
    inDepartment: handlerFor(editShiftContract, ({ venue, userId, department, params, body }) =>
      edited({ venue, userId, department, weekStart: params.weekStart, shiftId: params.shiftId, request: body }),
    ),
  };
}
