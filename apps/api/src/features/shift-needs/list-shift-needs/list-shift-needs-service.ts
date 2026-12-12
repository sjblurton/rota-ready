import type { ShiftNeed } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import type { DepartmentKey } from '#src/features/departments/department-data.js';
import { findShiftNeedsOfDepartment } from './list-shift-needs-data.js';

export function createListShiftNeedsService({ db }: { db: Db }) {
  return function listShiftNeeds(department: DepartmentKey): Promise<ShiftNeed[]> {
    return findShiftNeedsOfDepartment(db, department);
  };
}

export type ListShiftNeedsService = ReturnType<typeof createListShiftNeedsService>;
