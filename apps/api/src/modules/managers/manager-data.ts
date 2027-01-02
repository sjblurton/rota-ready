import { memberRole, type DepartmentAccessLevel } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';

export async function findManagersWithAccess(db: DbClient, venueId: string) {
  const members = await db.venueMember.findMany({
    where: { venueId, role: memberRole.manager },
    orderBy: [{ createdAt: 'asc' }, { userId: 'asc' }],
    select: { user: { select: { id: true, email: true } } },
  });
  const access = await db.departmentAccess.findMany({
    where: { userId: { in: members.map(({ user }) => user.id) }, department: { venueId, archivedAt: null } },
    select: { userId: true, departmentId: true, level: true },
    orderBy: [{ department: { createdAt: 'asc' } }, { departmentId: 'asc' }],
  });
  return members.map(({ user }) => ({
    ...user,
    access: access.filter((row) => row.userId === user.id).map(({ departmentId, level }) => ({ departmentId, level })),
  }));
}

type IsManagerOfVenueArguments = { venueId: string; userId: string };

export async function isManagerOfVenue(db: DbClient, { venueId, userId }: IsManagerOfVenueArguments) {
  return (await db.venueMember.count({ where: { venueId, userId, role: memberRole.manager } })) > 0;
}

type SaveDepartmentAccessArguments = { userId: string; departmentId: string };

export async function saveDepartmentAccess(
  db: DbClient,
  { userId, departmentId }: SaveDepartmentAccessArguments,
  level: DepartmentAccessLevel,
) {
  await db.departmentAccess.upsert({
    where: { userId_departmentId: { userId, departmentId } },
    create: { userId, departmentId, level },
    update: { level },
  });
}

type DeleteDepartmentAccessArguments = { userId: string; departmentId: string };

export async function deleteDepartmentAccess(db: DbClient, { userId, departmentId }: DeleteDepartmentAccessArguments) {
  await db.departmentAccess.deleteMany({ where: { userId, departmentId } });
}

export async function deleteAccessToDepartment(db: DbClient, departmentId: string) {
  await db.departmentAccess.deleteMany({ where: { departmentId } });
}

type RemoveManagerFromVenueArguments = { venueId: string; userId: string };

export async function removeManagerFromVenue(db: DbClient, { venueId, userId }: RemoveManagerFromVenueArguments) {
  await db.departmentAccess.deleteMany({ where: { userId, department: { venueId } } });
  await db.venueMember.deleteMany({ where: { venueId, userId, role: memberRole.manager } });
}
