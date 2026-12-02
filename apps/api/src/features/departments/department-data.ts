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

export function findActiveDepartment(db: DbClient, venueId: string, id: string) {
  return db.department.findFirst({ where: activeDepartment(venueId, id), select: departmentColumns });
}

export function createDepartment(db: DbClient, venueId: string, name: string, nameKey: string) {
  return db.department.create({ data: { venueId, name, nameKey }, select: departmentColumns });
}

export function renameActiveDepartment(db: DbClient, venueId: string, id: string, name: string, nameKey: string) {
  return db.department.update({
    where: activeDepartment(venueId, id),
    data: { name, nameKey },
    select: departmentColumns,
  });
}
