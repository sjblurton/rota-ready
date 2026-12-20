import { departmentNameKey } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { departmentColumns } from '#src/modules/departments/department-data.js';

type CreateDepartmentArguments = { venueId: string; name: string; closeDownMinutes: number };

export function createDepartment(db: DbClient, { venueId, name, closeDownMinutes }: CreateDepartmentArguments) {
  return db.department.create({
    data: { venueId, name, nameKey: departmentNameKey(name), closeDownMinutes },
    select: departmentColumns,
  });
}
