import { departmentNameKey, type UpdateDepartment } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';

export const departmentColumns = { id: true, name: true, closeDownMinutes: true } as const;
export interface DepartmentKey {
  id: string;
  venueId: string;
}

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

export async function isDepartmentNameTaken(
  db: DbClient,
  { venueId, name, exceptId }: { venueId: string; name: string; exceptId?: string | undefined },
) {
  const department = await db.department.findFirst({
    where: { venueId, nameKey: departmentNameKey(name), NOT: exceptId ? { id: exceptId } : {} },
    select: { id: true },
  });
  return department !== null;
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
