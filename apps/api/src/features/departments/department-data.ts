import { departmentNameKey } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';

const departmentColumns = { id: true, name: true } as const;
const firstDepartmentFirst = [{ createdAt: 'asc' }, { id: 'asc' }] as const;

function activeDepartment(venueId: string, id: string) {
  return { id, venueId, archivedAt: null };
}

export function findActiveDepartments(db: DbClient, venueId: string) {
  return db.department.findMany({
    where: { venueId, archivedAt: null },
    orderBy: [...firstDepartmentFirst],
    select: departmentColumns,
  });
}

export function findFirstActiveDepartment(db: DbClient, venueId: string) {
  return db.department.findFirstOrThrow({
    where: { venueId, archivedAt: null },
    orderBy: [...firstDepartmentFirst],
    select: departmentColumns,
  });
}

export function findDepartmentOfVenue(db: DbClient, venueId: string, id: string) {
  return db.department.findFirst({
    where: { id, venueId },
    select: { ...departmentColumns, venueId: true, archivedAt: true },
  });
}

export async function hasSeveralActiveDepartments(db: DbClient, venueId: string) {
  return (await db.department.count({ where: { venueId, archivedAt: null }, take: 2 })) > 1;
}

export function findActiveDepartment(db: DbClient, venueId: string, id: string) {
  return db.department.findFirst({ where: activeDepartment(venueId, id), select: departmentColumns });
}

export async function isDepartmentNameTaken(db: DbClient, venueId: string, name: string, exceptId?: string) {
  const department = await db.department.findFirst({
    where: { venueId, nameKey: departmentNameKey(name), NOT: exceptId ? { id: exceptId } : {} },
    select: { id: true },
  });
  return department !== null;
}

export function createDepartment(db: DbClient, venueId: string, name: string) {
  return db.department.create({
    data: { venueId, name, nameKey: departmentNameKey(name) },
    select: departmentColumns,
  });
}

export function renameDepartment(db: DbClient, id: string, name: string) {
  return db.department.update({
    where: { id },
    data: { name, nameKey: departmentNameKey(name) },
    select: departmentColumns,
  });
}

export async function hasActiveRoles(db: DbClient, departmentId: string) {
  return (await db.role.count({ where: { departmentId, archivedAt: null }, take: 1 })) > 0;
}

export async function hasShiftEndingAfter(db: DbClient, departmentId: string, instant: Date) {
  const shift = await db.shift.findFirst({
    where: { departmentId, deletedAt: null, endsAt: { gt: instant } },
    select: { id: true },
  });
  return shift !== null;
}

export async function archiveDepartment(db: DbClient, id: string, archivedAt: Date) {
  await db.department.update({ where: { id }, data: { archivedAt } });
}
