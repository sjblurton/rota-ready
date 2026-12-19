import type { Db } from '#src/lib/db.js';
import { findDepartmentIdsWithAccess } from './department-access-data.js';

export function createDepartmentAccessService({ db }: { db: Db }) {
  return {
    departmentIdsOf(userId: string, venueId: string) {
      return findDepartmentIdsWithAccess(db, userId, venueId);
    },
  };
}

export type DepartmentAccessService = ReturnType<typeof createDepartmentAccessService>;
