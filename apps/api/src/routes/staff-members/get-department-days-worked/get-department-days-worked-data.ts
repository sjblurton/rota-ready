import { rotaStatus, departmentAccessLevel } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { localDateColumn, localDateOfColumn } from '#src/lib/local-date-column.js';
import { activeStaffMember, type StaffMemberKey } from '#src/modules/staff-members/staff-member-data.js';
import { isCoverStillAsked } from '#src/modules/shifts/cover-request.js';

export function findActiveStaffMember(db: DbClient, key: StaffMemberKey) {
  return db.staffMember.findFirst({ where: activeStaffMember(key), select: { id: true } });
}

type FindStaffMemberEditableByArguments = { key: StaffMemberKey; userId: string };

const editableDepartment = (userId: string) => ({
  archivedAt: null,
  access: { some: { userId, level: departmentAccessLevel.edit } },
});

export function findStaffMemberEditableBy(db: DbClient, { key, userId }: FindStaffMemberEditableByArguments) {
  const department = editableDepartment(userId);
  return db.staffMember.findFirst({
    where: {
      ...activeStaffMember(key),
      OR: [
        { roles: { some: { role: { department } } } },
        { rotaRows: { some: { rota: { department } } } },
        { shifts: { some: { rota: { department } } } },
      ],
    },
    select: { id: true },
  });
}

type DateRange = { from: string; to: string };

type FindPublishedWeeksListingArguments = { key: StaffMemberKey; weeks: DateRange };

export async function findPublishedWeeksListing(db: DbClient, { key, weeks }: FindPublishedWeeksListingArguments) {
  const rows = await db.rotaRow.findMany({
    where: {
      staffMemberId: key.id,
      rota: {
        venueId: key.venueId,
        status: rotaStatus.published,
        weekStart: { gte: localDateColumn(weeks.from), lte: localDateColumn(weeks.to) },
      },
    },
    select: { rota: { select: { weekStart: true } } },
  });
  return rows.map(({ rota }) => localDateOfColumn(rota.weekStart));
}

type FindShiftsWorkedArguments = {
  key: StaffMemberKey;
  startingBetween: { from: Date; to: Date };
};

export async function findShiftsWorked(db: DbClient, { key, startingBetween }: FindShiftsWorkedArguments) {
  const shifts = await db.shift.findMany({
    where: {
      staffMemberId: key.id,
      venueId: key.venueId,
      deletedAt: null,
      rota: { status: rotaStatus.published },
      startsAt: { gte: startingBetween.from, lt: startingBetween.to },
    },
    include: { rota: { select: { status: true } } },
  });
  return shifts.filter((shift) => !isCoverStillAsked(shift, shift.rota.status));
}

type CountDepartmentsWithoutAccessArguments = { venueId: string; userId: string };

export function countDepartmentsWithoutAccess(
  db: DbClient,
  { venueId, userId }: CountDepartmentsWithoutAccessArguments,
) {
  return db.department.count({ where: { venueId, archivedAt: null, access: { none: { userId } } } });
}
