import type { Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';

export interface StaffMemberKey {
  id: string;
  venueId: string;
}

const roleColumns = { id: true, name: true } as const;

export const withRoles = {
  usualRole: { select: roleColumns },
  roles: { select: { role: { select: roleColumns } } },
} satisfies Prisma.StaffMemberInclude;

export type StaffMemberWithRoles = Prisma.StaffMemberGetPayload<{ include: typeof withRoles }>;

export function activeStaffMember({ id, venueId }: StaffMemberKey) {
  return { id, venueId, archivedAt: null };
}

export function findStaffMember(db: DbClient, id: string) {
  return db.staffMember.findUniqueOrThrow({ where: { id } });
}

type IsEmailTakenArguments = { venueId: string; email: string; exceptId?: string | undefined };

export async function isEmailTaken(db: DbClient, { venueId, email, exceptId }: IsEmailTakenArguments) {
  const holder = await db.staffMember.findFirst({
    where: { venueId, email, NOT: exceptId ? { id: exceptId } : {} },
    select: { id: true },
  });
  return holder !== null;
}

export function updateActiveStaffMember(db: DbClient, key: StaffMemberKey, data: Prisma.StaffMemberUpdateInput) {
  return db.staffMember.update({
    where: activeStaffMember(key),
    data: { ...data, version: { increment: 1 } },
    include: withRoles,
  });
}

type SetStaffLinkIfMissingArguments = { staffLinkTokenHash: string; staffLinkTokenCiphertext: string };

export async function setStaffLinkIfMissing(db: DbClient, id: string, columns: SetStaffLinkIfMissingArguments) {
  const { count } = await db.staffMember.updateMany({
    where: { id, staffLinkTokenHash: null },
    data: columns,
  });
  return count === 1;
}

type AddStaffMemberRoleArguments = { staffMemberId: string; roleId: string };

export async function addStaffMemberRole(db: DbClient, { staffMemberId, roleId }: AddStaffMemberRoleArguments) {
  const { count } = await db.staffMemberRole.createMany({ data: [{ staffMemberId, roleId }], skipDuplicates: true });
  if (count === 1) {
    await db.staffMember.update({ where: { id: staffMemberId }, data: { version: { increment: 1 } } });
  }
}

export async function raiseStaffMemberVersions(
  tx: Prisma.TransactionClient,
  venueId: string,
  where: Prisma.StaffMemberWhereInput,
) {
  const holders = await tx.staffMember.findMany({ where: { ...where, venueId }, select: { id: true } });
  const ids = holders.map(({ id }) => id);
  await lockActiveStaffMembersUntilCommit(tx, venueId, ids);
  await tx.staffMember.updateMany({ where: { id: { in: ids } }, data: { version: { increment: 1 } } });
}

export async function lockActiveStaffMembersUntilCommit(tx: Prisma.TransactionClient, venueId: string, ids: string[]) {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM staff_members
    WHERE id = ANY(${ids}::uuid[]) AND venue_id = ${venueId}::uuid AND archived_at IS NULL
    ORDER BY id
    FOR NO KEY UPDATE`;
  return new Set(rows.map(({ id }) => id));
}

export async function lockActiveStaffMemberUntilCommit(tx: Prisma.TransactionClient, { id, venueId }: StaffMemberKey) {
  const rows = await tx.$queryRaw<unknown[]>`
    SELECT 1 FROM staff_members
    WHERE id = ${id}::uuid AND venue_id = ${venueId}::uuid AND archived_at IS NULL
    FOR NO KEY UPDATE`;
  return rows.length === 1;
}

export async function findUsualRole(db: DbClient, staffMemberId: string) {
  const staffMember = await db.staffMember.findUnique({
    where: { id: staffMemberId },
    select: { usualRole: { select: { ...roleColumns, departmentId: true } } },
  });
  return staffMember?.usualRole ?? null;
}

export async function activeStaffMemberExists(db: DbClient, key: StaffMemberKey) {
  return (await db.staffMember.count({ where: activeStaffMember(key) })) > 0;
}

export function findStaffMemberNames(db: DbClient, venueId: string, ids: string[]) {
  return db.staffMember.findMany({
    where: { venueId, id: { in: ids } },
    select: { id: true, name: true },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });
}

export function findVenueOfStaffMember(db: DbClient, staffMemberId: string) {
  return db.staffMember.findUnique({
    where: { id: staffMemberId },
    select: { venue: { select: { name: true, appName: true, appLetters: true } } },
  });
}

type HasRoleInDepartmentArguments = { staffMemberId: string; departmentId: string };

export async function hasRoleInDepartment(db: DbClient, { staffMemberId, departmentId }: HasRoleInDepartmentArguments) {
  const found = await db.staffMemberRole.count({ where: { staffMemberId, role: { departmentId, archivedAt: null } } });
  return found > 0;
}

export async function findStaffMemberIdsOfDepartment(db: DbClient, departmentId: string) {
  const roles = await db.staffMemberRole.findMany({
    where: { role: { departmentId, archivedAt: null } },
    select: { staffMemberId: true },
  });
  return roles.map(({ staffMemberId }) => staffMemberId);
}
