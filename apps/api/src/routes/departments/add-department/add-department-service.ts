import { apiErrorCode, DEPARTMENT_LIMIT, departmentNameKey, type NewDepartment } from '@rota-ready/shared';
import type { Prisma } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { copyOpeningPeriods } from '#src/modules/opening-hours/opening-hours-data.js';
import {
  findActiveDepartment,
  findActiveDepartments,
  isDepartmentNameTaken,
  updateDepartment,
  type DepartmentKey,
} from '#src/modules/departments/department-data.js';
import { withVenueLocked, type SavedDepartment } from '#src/modules/departments/department-service.js';
import { createDepartment } from './add-department-data.js';

interface HoursSource {
  id: string;
  closeDownMinutes: number;
}

type AddRefusal = 'not_found' | 'invalid_request' | 'department_name_taken' | 'department_limit_reached';

type CreateWithHoursOfArguments = { venueId: string; name: string; source: HoursSource };

async function createWithHoursOf(
  tx: Prisma.TransactionClient,
  { venueId, name, source }: CreateWithHoursOfArguments,
): Promise<SavedDepartment> {
  const department = await createDepartment(tx, { venueId, name, closeDownMinutes: source.closeDownMinutes });
  await copyOpeningPeriods(tx, source.id, { id: department.id, venueId });
  return { ok: true, department };
}

type AddNamedArguments = { venueId: string; name: string; source: HoursSource };

async function addNamed(
  tx: Prisma.TransactionClient,
  { venueId, name, source }: AddNamedArguments,
): Promise<SavedDepartment | Refused<'department_name_taken'>> {
  if (await isDepartmentNameTaken(tx, { venueId, name })) {
    return refuse(apiErrorCode.department_name_taken);
  }
  return createWithHoursOf(tx, { venueId, name, source });
}

type SplitTheOnlyDepartmentArguments = { name: string; currentDepartmentName: string };

async function splitTheOnlyDepartment(
  tx: Prisma.TransactionClient,
  only: DepartmentKey & HoursSource,
  { name, currentDepartmentName }: SplitTheOnlyDepartmentArguments,
): Promise<SavedDepartment | Refused<'department_name_taken'>> {
  const doesNameClash = departmentNameKey(name) === departmentNameKey(currentDepartmentName);
  if (
    doesNameClash ||
    (await isDepartmentNameTaken(tx, { venueId: only.venueId, name: currentDepartmentName, exceptId: only.id })) ||
    (await isDepartmentNameTaken(tx, { venueId: only.venueId, name, exceptId: only.id }))
  ) {
    return refuse(apiErrorCode.department_name_taken);
  }
  await updateDepartment(tx, only.id, { name: currentDepartmentName });
  return createWithHoursOf(tx, { venueId: only.venueId, name, source: only });
}

type HoursSourceArguments = { venueId: string; departments: HoursSource[]; copyHoursFrom: string | undefined };

async function hoursSource(
  tx: Prisma.TransactionClient,
  { venueId, departments, copyHoursFrom }: HoursSourceArguments,
): Promise<HoursSource | undefined> {
  if (copyHoursFrom === undefined) {
    return departments[0];
  }
  return (await findActiveDepartment(tx, { venueId, id: copyHoursFrom })) ?? undefined;
}

export function createAddDepartmentService({ db }: { db: Db }) {
  return function addDepartment(
    venueId: string,
    { name, currentDepartmentName, copyHoursFrom }: NewDepartment,
  ): Promise<SavedDepartment | Refused<AddRefusal>> {
    return withVenueLocked(db, venueId, async (tx) => {
      const departments = await findActiveDepartments(tx, venueId);
      if (departments.length >= DEPARTMENT_LIMIT) {
        return refuse(apiErrorCode.department_limit_reached);
      }
      const source = await hoursSource(tx, { venueId, departments, copyHoursFrom });
      if (!source) {
        return refuse(apiErrorCode.not_found);
      }
      if (currentDepartmentName === undefined) {
        return addNamed(tx, { venueId, name, source });
      }
      const [only, ...others] = departments;
      if (!only || others.length > 0) {
        return refuse(apiErrorCode.invalid_request);
      }
      return splitTheOnlyDepartment(tx, { ...only, venueId }, { name, currentDepartmentName });
    });
  };
}

export type AddDepartmentService = ReturnType<typeof createAddDepartmentService>;
