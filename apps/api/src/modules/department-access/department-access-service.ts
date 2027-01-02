import type { Db } from '#src/lib/db.js';
import { canEditDepartment } from './can-edit-department.js';
import {
  findDepartmentIdsWithAccess,
  findDepartmentIdsWithEditAccess,
  hasEditAccessInVenue,
} from './department-access-data.js';

type DepartmentIdsOfArguments = { userId: string; venueId: string };

type CanEditDepartmentArguments = { userId: string; departmentId: string };

export function createDepartmentAccessService({ db }: { db: Db }) {
  return {
    departmentIdsOf({ userId, venueId }: DepartmentIdsOfArguments) {
      return findDepartmentIdsWithAccess(db, { userId, venueId });
    },
    canEditDepartment({ userId, departmentId }: CanEditDepartmentArguments) {
      return canEditDepartment(db, { userId, departmentId });
    },
    editableDepartmentIdsOf({ userId, venueId }: DepartmentIdsOfArguments) {
      return findDepartmentIdsWithEditAccess(db, { userId, venueId });
    },
    canEditAnyDepartment({ userId, venueId }: DepartmentIdsOfArguments) {
      return hasEditAccessInVenue(db, { userId, venueId });
    },
  };
}

export type DepartmentAccessService = ReturnType<typeof createDepartmentAccessService>;
