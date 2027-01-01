import { apiErrorCode, type StaffMemberHoursRequest } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse } from '#src/lib/service-result.js';
import { findStaffMember, type StaffMemberKey } from '#src/modules/staff-members/staff-member-data.js';
import { saveStaffMember, withStaffMemberLocked } from '#src/modules/staff-members/staff-member-service.js';
import { minutesFromHours } from '#src/modules/staff-members/weekly-hours.js';

export function createSetStaffMemberHoursService({ db }: { db: Db }) {
  return function setStaffMemberHours(
    key: StaffMemberKey,
    { targetHours, maximumHours, hoursVersion }: StaffMemberHoursRequest,
  ) {
    return withStaffMemberLocked<'staff_member_hours_out_of_date'>(db, key, async (tx) => {
      const existing = await findStaffMember(tx, key.id);
      if (hoursVersion !== undefined && existing.hoursVersion !== hoursVersion) {
        return refuse(apiErrorCode.staff_member_hours_out_of_date);
      }
      return saveStaffMember(tx, key, {
        targetMinutes: minutesFromHours(targetHours),
        maximumMinutes: minutesFromHours(maximumHours),
        hoursVersion: { increment: 1 },
      });
    });
  };
}

export type SetStaffMemberHoursService = ReturnType<typeof createSetStaffMemberHoursService>;
