import { byRoleName, staffMemberSchema } from '@rota-ready/shared';
import type { StaffMemberWithRoles } from './staff-member-data.js';
import { hoursFromMinutes } from './weekly-hours.js';

export function toStaffMember(staffMember: StaffMemberWithRoles) {
  const { id, name, usualRole, roles, email, phone, targetMinutes, maximumMinutes, hoursVersion, note } = staffMember;
  return staffMemberSchema.parse({
    id,
    name,
    usualRole,
    roles: roles.map(({ role }) => role).toSorted(byRoleName),
    email,
    phone,
    targetHours: hoursFromMinutes(targetMinutes),
    maximumHours: hoursFromMinutes(maximumMinutes),
    hoursVersion,
    note,
  });
}
