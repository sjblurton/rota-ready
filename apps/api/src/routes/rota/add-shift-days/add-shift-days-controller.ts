import type { Clock } from '#src/lib/clock.js';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { managerLimitOf } from '#src/modules/shifts/manager-limit.js';
import { shiftRefusal, toSavedShift } from '#src/modules/shifts/shift-response.js';
import { addShiftDaysContract } from './add-shift-days-contract.js';
import type { AddShiftDaysService } from './add-shift-days-service.js';

export function addShiftDaysController(addShiftDays: AddShiftDaysService, clock: Clock) {
  return {
    inDepartment: handlerFor(addShiftDaysContract, async ({ venue, userId, role, department, params, body }) => {
      const result = await addShiftDays({
        venue,
        userId,
        weekStart: params.weekStart,
        shifts: body.shifts,
        limit: managerLimitOf({ role, department }),
      });
      if (!result.ok) {
        return result;
      }
      return reply({
        added: result.added.map(({ shift, rotaStatus }) => toSavedShift(shift, rotaStatus, clock.now())),
        refused: result.refused.map(({ startsAt, refusal }) => {
          const { code, details } = shiftRefusal(refusal);
          return { startsAt, code, ...details };
        }),
      });
    }),
  };
}
