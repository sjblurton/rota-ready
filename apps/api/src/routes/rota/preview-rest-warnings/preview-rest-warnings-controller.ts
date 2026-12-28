import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toRestWarningShift } from '#src/modules/shifts/shift-response.js';
import { previewRestWarningsContract } from './preview-rest-warnings-contract.js';
import type { PreviewRestWarningsService } from './preview-rest-warnings-service.js';

export function previewRestWarningsController(previewRestWarnings: PreviewRestWarningsService) {
  return handlerFor(previewRestWarningsContract, async ({ venue, department, params, body }) => {
    const { shiftId, ...request } = body;
    const result = await previewRestWarnings({
      venue,
      department,
      weekStart: params.weekStart,
      request,
      shiftId,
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
