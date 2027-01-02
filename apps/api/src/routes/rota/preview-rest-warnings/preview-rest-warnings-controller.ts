import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { managerLimitOf } from '#src/modules/shifts/manager-limit.js';
import { toRestWarningShift } from '#src/modules/shifts/shift-response.js';
import { previewRestWarningsContract } from './preview-rest-warnings-contract.js';
import type { PreviewRestWarningsService } from './preview-rest-warnings-service.js';

export function previewRestWarningsController(previewRestWarnings: PreviewRestWarningsService) {
  return handlerFor(previewRestWarningsContract, async ({ venue, role, department, params, body }) => {
    const { shiftId, ...request } = body;
    const result = await previewRestWarnings({
      venue,
      department,
      weekStart: params.weekStart,
      request,
      shiftId,
      limit: managerLimitOf({ role, department }),
    });
    if (!result.ok) {
      return result;
    }
    const restWarnings = result.shortRest.map(({ restMinutes, otherShiftComes, otherShift }) => ({
      restMinutes,
      otherShiftComes,
      otherShift: toRestWarningShift(otherShift, result.departmentId),
    }));
    return reply({ restWarnings });
  });
}
