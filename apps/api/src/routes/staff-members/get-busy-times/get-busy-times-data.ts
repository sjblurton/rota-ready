import type { DbClient } from '#src/lib/db.js';
import { activeStaffMember, type StaffMemberKey } from '#src/modules/staff-members/staff-member-data.js';

export function findActiveStaffMember(db: DbClient, key: StaffMemberKey) {
  return db.staffMember.findFirst({ where: activeStaffMember(key), select: { id: true } });
}

type FindLiveShiftsOfStaffMemberBetweenArguments = { staffMemberId: string; from: Date; to: Date };

export function findLiveShiftsOfStaffMemberBetween(
  db: DbClient,
  { staffMemberId, from, to }: FindLiveShiftsOfStaffMemberBetweenArguments,
) {
  return db.shift.findMany({
    where: { staffMemberId, deletedAt: null, startsAt: { lt: to }, endsAt: { gt: from } },
    select: { id: true, startsAt: true, endsAt: true },
    orderBy: { startsAt: 'asc' },
  });
}
