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

export async function isManagerOfVenue(db: DbClient, venueId: string, userId: string) {
  return (await db.venueMember.count({ where: { venueId, userId, role: MemberRole.manager } })) > 0;
}

export async function saveDepartmentAccess(
  db: DbClient,
  { userId, departmentId }: { userId: string; departmentId: string },
  level: DepartmentAccessLevel,
) {
  await db.departmentAccess.upsert({
    where: { userId_departmentId: { userId, departmentId } },
    create: { userId, departmentId, level },
    update: { level },
  });
}

export async function deleteDepartmentAccess(
  db: DbClient,
  { userId, departmentId }: { userId: string; departmentId: string },
) {
  await db.departmentAccess.deleteMany({ where: { userId, departmentId } });
}

export async function removeManagerFromVenue(db: DbClient, venueId: string, userId: string) {
  await db.departmentAccess.deleteMany({ where: { userId, department: { venueId } } });
  await db.venueMember.deleteMany({ where: { venueId, userId, role: MemberRole.manager } });
}
