import type { Db } from '#src/lib/db.js';
import { findDepartmentIdsWithAccess } from './department-access-data.js';

type DepartmentIdsOfArgs = { userId: string; venueId: string };

export function createDepartmentAccessService({ db }: { db: Db }) {
  return {
    departmentIdsOf({ userId, venueId }: DepartmentIdsOfArgs) {
      return findDepartmentIdsWithAccess(db, { userId, venueId });
    },
  };
}

export type DepartmentAccessService = ReturnType<typeof createDepartmentAccessService>;
