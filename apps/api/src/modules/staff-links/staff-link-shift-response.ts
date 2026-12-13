import { staffLinkShiftSchema, type ShownShiftTimes } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import { shiftFields } from '#src/modules/shifts/shift-response.js';
import { notificationOf } from '#src/modules/shift-notifications/shift-notification.js';
import type { StaffLinkShift } from './staff-link-data.js';

export function toIsoTimes({ startsAt, endsAt, untilClose }: ShownShiftTimes) {
  return { startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), untilClose };
}

export function toStaffLinkShift(shift: StaffLinkShift, clock: Clock) {
  const { changed, previous } = notificationOf(shift, shift.rota.status);
  return staffLinkShiftSchema.parse({
    ...shiftFields(shift, clock.now()),
    department: shift.department.name,
    changed,
    previous: previous && toIsoTimes(previous),
  });
}
