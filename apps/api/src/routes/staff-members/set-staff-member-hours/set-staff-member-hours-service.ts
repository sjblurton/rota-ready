import type { StaffMemberHoursRequest } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import type { StaffMemberKey } from '#src/modules/staff-members/staff-member-data.js';
import { saveStaffMember, withStaffMemberLocked } from '#src/modules/staff-members/staff-member-service.js';
import { minutesFromHours } from '#src/modules/staff-members/weekly-hours.js';

export function createSetStaffMemberHoursService({ db }: { db: Db }) {
  return function setStaffMemberHours(
    key: StaffMemberKey,
    { targetHours, maximumHours, version }: StaffMemberHoursRequest,
  ) {
    return withStaffMemberLocked(db, { ...key, seenVersion: version }, (tx) =>
      saveStaffMember(tx, key, {
        targetMinutes: minutesFromHours(targetHours),
        maximumMinutes: minutesFromHours(maximumHours),
      }),
    );
  };
}

export type SetStaffMemberHoursService = ReturnType<typeof createSetStaffMemberHoursService>;
