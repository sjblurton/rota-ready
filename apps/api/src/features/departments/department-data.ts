import { departmentNameKey, type UpdateDepartment } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';

const departmentColumns = { id: true, name: true, closeDownMinutes: true } as const;
export interface DepartmentKey {
  id: string;
  venueId: string;
}

export const firstDepartmentFirst = [{ createdAt: 'asc' }, { id: 'asc' }] as const;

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

export async function findCloseDownMinutes(db: DbClient, { id, venueId }: DepartmentKey) {
  const { closeDownMinutes } = await db.department.findUniqueOrThrow({
    where: { id, venueId },
    select: { closeDownMinutes: true },
  });
  return closeDownMinutes;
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

export function createDepartment(db: DbClient, venueId: string, name: string, closeDownMinutes: number) {
  return db.department.create({
    data: { venueId, name, nameKey: departmentNameKey(name), closeDownMinutes },
    select: departmentColumns,
  });
}

export function updateDepartment(db: DbClient, id: string, { name, closeDownMinutes }: UpdateDepartment) {
  return db.department.update({
    where: { id },
    data: {
      ...(name !== undefined && { name, nameKey: departmentNameKey(name) }),
      ...(closeDownMinutes !== undefined && { closeDownMinutes }),
    },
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
