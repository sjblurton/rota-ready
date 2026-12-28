import { appLettersFor, appNameFor, firstNameOf, removedShiftSchema, type ShownShiftTimes } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toIsoTimes, toStaffLinkShift } from '#src/modules/staff-links/staff-link-shift-response.js';
import { getStaffLinkPageContract } from './get-staff-link-page-contract.js';
import type { GetStaffLinkPageService } from './get-staff-link-page-service.js';

function toStaffLinkRemovedShift({ id, ...times }: ShownShiftTimes & { id: string }) {
  return removedShiftSchema.parse({ id, ...toIsoTimes(times) });
}

export function getStaffLinkPageController(getStaffLinkPage: GetStaffLinkPageService, clock: Clock) {
  return handlerFor(getStaffLinkPageContract, async ({ staffMember }) => {
    const { shifts, removedShifts, showsDepartments } = await getStaffLinkPage(staffMember);
    return reply({
      firstName: firstNameOf(staffMember.name),
      venueName: staffMember.venue.name,
      timeZone: staffMember.venue.timeZone,
      showsDepartments,
      app: {
        id: staffMember.id,
        name: appNameFor(staffMember.venue.name),
        letters: appLettersFor(staffMember.venue.name),
      },
      shifts: shifts.map((shift) => toStaffLinkShift(shift, clock)),
      removedShifts: removedShifts.map(toStaffLinkRemovedShift),
    });
  });
}
