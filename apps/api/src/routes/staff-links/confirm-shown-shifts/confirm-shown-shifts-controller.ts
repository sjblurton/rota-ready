import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { confirmShownShiftsContract } from './confirm-shown-shifts-contract.js';
import type { ConfirmShownShiftsService } from './confirm-shown-shifts-service.js';

export function confirmShownShiftsController(confirmShownShifts: ConfirmShownShiftsService) {
  return handlerFor(confirmShownShiftsContract, async ({ staffMember, body }) =>
    reply({
      confirmedShiftIds: await confirmShownShifts({
        staffMemberId: staffMember.id,
        venueId: staffMember.venueId,
        shifts: body.shifts,
      }),
    }),
  );
}
