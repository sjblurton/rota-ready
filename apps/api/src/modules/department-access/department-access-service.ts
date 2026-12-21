import type { Db } from '#src/lib/db.js';
import { canEditAnyDepartment, findDepartmentIdsWithAccess } from './department-access-data.js';

type DepartmentIdsOfArguments = { userId: string; venueId: string };

export function createDepartmentAccessService({ db }: { db: Db }) {
  return {
    departmentIdsOf({ userId, venueId }: DepartmentIdsOfArguments) {
      return findDepartmentIdsWithAccess(db, { userId, venueId });
    },
    canEditAnyDepartment({ userId, venueId }: DepartmentIdsOfArguments) {
      return canEditAnyDepartment(db, { userId, venueId });
    },
  };
}

export type DepartmentAccessService = ReturnType<typeof createDepartmentAccessService>;
