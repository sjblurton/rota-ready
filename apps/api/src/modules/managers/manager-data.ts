import { MemberRole, type DepartmentAccessLevel } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';

export async function findManagersWithAccess(db: DbClient, venueId: string) {
  const members = await db.venueMember.findMany({
    where: { venueId, role: MemberRole.manager },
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

type IsManagerOfVenueArgs = { venueId: string; userId: string };

export async function isManagerOfVenue(db: DbClient, { venueId, userId }: IsManagerOfVenueArgs) {
  return (await db.venueMember.count({ where: { venueId, userId, role: MemberRole.manager } })) > 0;
}

type SaveDepartmentAccessArgs = { userId: string; departmentId: string };

export async function saveDepartmentAccess(
  db: DbClient,
  { userId, departmentId }: SaveDepartmentAccessArgs,
  level: DepartmentAccessLevel,
) {
  await db.departmentAccess.upsert({
    where: { userId_departmentId: { userId, departmentId } },
    create: { userId, departmentId, level },
    update: { level },
  });
}

type DeleteDepartmentAccessArgs = { userId: string; departmentId: string };

export async function deleteDepartmentAccess(db: DbClient, { userId, departmentId }: DeleteDepartmentAccessArgs) {
  await db.departmentAccess.deleteMany({ where: { userId, departmentId } });
}

type RemoveManagerFromVenueArgs = { venueId: string; userId: string };

export async function removeManagerFromVenue(db: DbClient, { venueId, userId }: RemoveManagerFromVenueArgs) {
  await db.departmentAccess.deleteMany({ where: { userId, department: { venueId } } });
  await db.venueMember.deleteMany({ where: { venueId, userId, role: MemberRole.manager } });
}
