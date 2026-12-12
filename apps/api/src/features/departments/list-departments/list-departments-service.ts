import type { Department } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { findActiveDepartments } from '#src/features/departments/department-data.js';

export function createListDepartmentsService({ db }: { db: Db }) {
  return function listDepartments(venueId: string): Promise<Department[]> {
    return findActiveDepartments(db, venueId);
  };
}

export type ListDepartmentsService = ReturnType<typeof createListDepartmentsService>;
