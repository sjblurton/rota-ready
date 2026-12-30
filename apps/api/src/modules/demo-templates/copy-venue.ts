import { randomUUID } from 'node:crypto';
import { MemberRole } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { newStaffLinkColumns } from '#src/modules/staff-members/staff-member-service.js';
import { readVenueRows, type VenueRows } from './copy-venue-data.js';

export const COPIED_VENUE_TABLES = [
  'departments',
  'roles',
  'staff_members',
  'staff_member_roles',
  'rotas',
  'rota_rows',
  'shifts',
  'shift_removals',
  'opening_periods',
  'shift_needs',
  'special_days',
  'special_day_periods',
  'special_day_departments',
  'special_day_department_periods',
  'unavailable_dates',
  'unavailable_every_week',
];

export const SKIPPED_VENUE_TABLES = [
  'venue_members',
  'department_access',
  'rota_history',
  'draft_runs',
  'usage_records',
  'error_occurrences',
  'demo_templates',
];

function idsForTheCopy() {
  const copies = new Map<string, string>();
  return function copyOf(id: string) {
    const copy = copies.get(id) ?? randomUUID();
    copies.set(id, copy);
    return copy;
  };
}

type CopyOf = ReturnType<typeof idsForTheCopy>;

type RenumberedArguments = { rows: VenueRows; copyOf: CopyOf; staffLinkKey: Buffer };

function renumbered({ rows, copyOf, staffLinkKey }: RenumberedArguments) {
  const copyOfAny = (id: string | null) => (id === null ? null : copyOf(id));
  const inCopy = <Row extends { id: string; venueId: string }>(row: Row) => ({
    ...row,
    id: copyOf(row.id),
    venueId: copyOf(row.venueId),
  });
  const ofStaffMember = <Row extends { id: string; staffMemberId: string }>(row: Row) => ({
    ...row,
    id: copyOf(row.id),
    staffMemberId: copyOf(row.staffMemberId),
  });
  return {
    departments: rows.departments.map(inCopy),
    roles: rows.roles.map((role) => ({ ...inCopy(role), departmentId: copyOf(role.departmentId) })),
    staffMembers: rows.staffMembers.map((staffMember) => ({
      ...inCopy(staffMember),
      usualRoleId: copyOf(staffMember.usualRoleId),
      ...(staffMember.staffLinkTokenHash !== null && newStaffLinkColumns(staffLinkKey).columns),
    })),
    staffMemberRoles: rows.staffMemberRoles.map((row) => ({
      staffMemberId: copyOf(row.staffMemberId),
      roleId: copyOf(row.roleId),
    })),
    rotas: rows.rotas.map((rota) => ({ ...inCopy(rota), departmentId: copyOf(rota.departmentId) })),
    rotaRows: rows.rotaRows.map((row) => ({
      ...row,
      rotaId: copyOf(row.rotaId),
      staffMemberId: copyOf(row.staffMemberId),
    })),
    shifts: rows.shifts.map((shift) => ({
      ...inCopy(shift),
      rotaId: copyOf(shift.rotaId),
      departmentId: copyOf(shift.departmentId),
      staffMemberId: copyOf(shift.staffMemberId),
      roleId: copyOf(shift.roleId),
      notifiedStaffMemberId: copyOfAny(shift.notifiedStaffMemberId),
      previousStaffMemberId: copyOfAny(shift.previousStaffMemberId),
      draftRunId: null,
    })),
    shiftRemovals: rows.shiftRemovals.map((removal) => ({
      ...ofStaffMember(removal),
      shiftId: copyOf(removal.shiftId),
    })),
    openingPeriods: rows.openingPeriods.map((period) => ({
      ...inCopy(period),
      departmentId: copyOf(period.departmentId),
    })),
    shiftNeeds: rows.shiftNeeds.map((need) => ({ ...inCopy(need), roleId: copyOf(need.roleId) })),
    specialDays: rows.specialDays.map(inCopy),
    specialDayPeriods: rows.specialDayPeriods.map((period) => ({
      ...period,
      id: copyOf(period.id),
      specialDayId: copyOf(period.specialDayId),
    })),
    specialDayDepartments: rows.specialDayDepartments.map((row) => ({
      ...row,
      id: copyOf(row.id),
      specialDayId: copyOf(row.specialDayId),
      departmentId: copyOf(row.departmentId),
    })),
    specialDayDepartmentPeriods: rows.specialDayDepartmentPeriods.map((period) => ({
      ...period,
      id: copyOf(period.id),
      specialDayDepartmentId: copyOf(period.specialDayDepartmentId),
    })),
    unavailableDates: rows.unavailableDates.map(ofStaffMember),
    unavailableEveryWeek: rows.unavailableEveryWeek.map(ofStaffMember),
  };
}

type CopyVenueArguments = { venueId: string; ownerUserId: string; staffLinkKey: Buffer };

export async function copyVenue(db: DbClient, { venueId, ownerUserId, staffLinkKey }: CopyVenueArguments) {
  const rows = await readVenueRows(db, venueId);
  const copyOf = idsForTheCopy();
  const copy = renumbered({ rows, copyOf, staffLinkKey });
  const { id: _templateId, createdAt: _createdAt, ...settings } = rows.venue;
  await db.venue.create({
    data: { ...settings, id: copyOf(venueId), members: { create: { userId: ownerUserId, role: MemberRole.owner } } },
  });
  await db.department.createMany({ data: copy.departments });
  await db.role.createMany({ data: copy.roles });
  await db.staffMember.createMany({ data: copy.staffMembers });
  await db.staffMemberRole.createMany({ data: copy.staffMemberRoles });
  await db.rota.createMany({ data: copy.rotas });
  await db.rotaRow.createMany({ data: copy.rotaRows });
  await db.shift.createMany({ data: copy.shifts });
  await db.shiftRemoval.createMany({ data: copy.shiftRemovals });
  await db.openingPeriod.createMany({ data: copy.openingPeriods });
  await db.shiftNeed.createMany({ data: copy.shiftNeeds });
  await db.specialDay.createMany({ data: copy.specialDays });
  await db.specialDayPeriod.createMany({ data: copy.specialDayPeriods });
  await db.specialDayDepartment.createMany({ data: copy.specialDayDepartments });
  await db.specialDayDepartmentPeriod.createMany({ data: copy.specialDayDepartmentPeriods });
  await db.unavailableDate.createMany({ data: copy.unavailableDates });
  await db.unavailableEveryWeek.createMany({ data: copy.unavailableEveryWeek });
  return copyOf(venueId);
}
