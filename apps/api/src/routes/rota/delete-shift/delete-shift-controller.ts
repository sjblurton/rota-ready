import { handlerFor } from '#src/contracts/endpoint.js';
import { deleteShiftContract } from './delete-shift-contract.js';
import type { DeleteShiftService } from './delete-shift-service.js';

export function deleteShiftController(deleteShift: DeleteShiftService) {
  return {
    inDepartment: handlerFor(deleteShiftContract, ({ venue, userId, department, params }) =>
      deleteShift(venue.id, userId, department, params.weekStart, params.shiftId),
    ),
  };
}
