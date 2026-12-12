import type { StaffMemberHours } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import type { StaffMemberKey } from '#src/features/staff-members/staff-member-data.js';
import { saveStaffMember, withStaffMemberLocked } from '#src/features/staff-members/staff-member-service.js';
import { minutesFromHours } from '#src/features/staff-members/weekly-hours.js';

export function createSetStaffMemberHoursService({ db }: { db: Db }) {
  return function setStaffMemberHours(key: StaffMemberKey, { targetHours, maximumHours }: StaffMemberHours) {
    return withStaffMemberLocked(db, key, (tx) =>
      saveStaffMember(tx, key, {
        targetMinutes: minutesFromHours(targetHours),
        maximumMinutes: minutesFromHours(maximumHours),
      }),
    );
  };
}

export type SetStaffMemberHoursService = ReturnType<typeof createSetStaffMemberHoursService>;
