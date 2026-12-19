import { staffLinkShiftSchema, type ShownShiftTimes } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import { shiftFields } from '#src/modules/shifts/shift-response.js';
import { previousShownToStaff, type ShownToStaff } from '#src/modules/shift-notifications/shift-notification.js';
import type { StaffLinkShift } from './staff-link-data.js';

export function toIsoTimes({ startsAt, endsAt, untilClose }: ShownShiftTimes) {
  return { startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), untilClose };
}

export function toStaffLinkShift(shift: ShownToStaff<StaffLinkShift>, clock: Clock) {
  const previous = previousShownToStaff(shift);
  const { roleId, ...fields } = shiftFields(shift, clock.now());
  return staffLinkShiftSchema.parse({
    ...fields,
    ...(shift.sameStaffMember ? { roleId } : { notes: null, role: null }),
    changed: false,
    department: shift.department.name,
    previous: previous && toIsoTimes(previous),
  });
}
