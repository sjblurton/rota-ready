import type { Clock } from '#src/lib/clock.js';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { managerLimitOf } from '#src/modules/shifts/manager-limit.js';
import { shiftRefusal, toSavedShift } from '#src/modules/shifts/shift-response.js';
import { addShiftContract } from './add-shift-contract.js';
import type { AddShiftService } from './add-shift-service.js';

export function addShiftController(addShift: AddShiftService, clock: Clock) {
  async function added(input: Parameters<AddShiftService>[0]) {
    const result = await addShift(input);
    return result.ok ? reply(toSavedShift(result.shift, result.rotaStatus, clock.now())) : shiftRefusal(result);
  }

  return {
    inDepartment: handlerFor(addShiftContract, ({ venue, userId, role, department, params, body }) =>
      added({
        venue,
        userId,
        weekStart: params.weekStart,
        request: body,
        limit: managerLimitOf({ role, department }),
      }),
    ),
  };
}
