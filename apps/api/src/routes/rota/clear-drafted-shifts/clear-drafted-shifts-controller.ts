import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { clearDraftedShiftsContract } from './clear-drafted-shifts-contract.js';
import type { ClearDraftedShiftsService } from './clear-drafted-shifts-service.js';

export function clearDraftedShiftsController(clearDraftedShifts: ClearDraftedShiftsService) {
  return {
    inDepartment: handlerFor(clearDraftedShiftsContract, async ({ venue, userId, department, params, body }) => {
      const cleared = await clearDraftedShifts({
        venueId: venue.id,
        userId,
        department,
        weekStart: params.weekStart,
        shiftIds: body.shiftIds,
        seenShifts: body.seenShifts,
      });
      if (!cleared.ok) {
        return cleared;
      }
      return reply({ removedShiftIds: cleared.removedShiftIds });
    }),
  };
}
