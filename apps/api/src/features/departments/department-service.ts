import {
  apiErrorCode,
  DEPARTMENT_LIMIT,
  departmentNameKey,
  type Department,
  type NewDepartment,
  type UpdateDepartment,
} from '@rota-ready/shared';
import type { Prisma } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockVenueUntilCommit } from '#src/features/venues/venue-data.js';
import { copyOpeningPeriods } from '#src/features/opening-hours/opening-hours-data.js';
import { moveUntilCloseShiftsToClose } from '#src/features/rota/shift-service.js';
import {
  archiveDepartment,
  createDepartment,
  findActiveDepartment,
  findActiveDepartments,
  findDepartmentOfVenue,
  findFirstActiveDepartment,
  hasActiveRoles,
  hasSeveralActiveDepartments,
  hasShiftEndingAfter,
  isDepartmentNameTaken,
  updateDepartment,
  type DepartmentKey,
} from './department-data.js';

interface HoursSource {
  id: string;
  closeDownMinutes: number;
}

type Saved = { ok: true; department: Department };

type AddRefusal = 'not_found' | 'invalid_request' | 'department_name_taken' | 'department_limit_reached';

type ArchiveRefusal = 'not_found' | 'department_is_last' | 'department_has_roles' | 'department_has_upcoming_shifts';

async function archiveRefusal(
  tx: Prisma.TransactionClient,
  { id, venueId }: DepartmentKey,
  now: Date,
): Promise<Refused<ArchiveRefusal> | null> {
  if (!(await findActiveDepartment(tx, venueId, id))) return refuse(apiErrorCode.not_found);
  if (!(await hasSeveralActiveDepartments(tx, venueId))) return refuse(apiErrorCode.department_is_last);
  if (await hasActiveRoles(tx, id)) return refuse(apiErrorCode.department_has_roles);
  if (await hasShiftEndingAfter(tx, id, now)) return refuse(apiErrorCode.department_has_upcoming_shifts);
  return null;
}

async function createWithHoursOf(
  tx: Prisma.TransactionClient,
  venueId: string,
  name: string,
  source: HoursSource,
): Promise<Saved> {
  const department = await createDepartment(tx, venueId, name, source.closeDownMinutes);
  await copyOpeningPeriods(tx, source.id, { id: department.id, venueId });
  return { ok: true, department };
}

async function addNamed(
  tx: Prisma.TransactionClient,
  venueId: string,
  name: string,
  source: HoursSource,
): Promise<Saved | Refused<'department_name_taken'>> {
  if (await isDepartmentNameTaken(tx, venueId, name)) {
    return refuse(apiErrorCode.department_name_taken);
  }
  return createWithHoursOf(tx, venueId, name, source);
}

async function updateRefusal(
  tx: Prisma.TransactionClient,
  { id, venueId }: DepartmentKey,
  { name }: UpdateDepartment,
): Promise<Refused<'not_found' | 'department_name_taken'> | null> {
  if (!(await findActiveDepartment(tx, venueId, id))) return refuse(apiErrorCode.not_found);
  if (name !== undefined && (await isDepartmentNameTaken(tx, venueId, name, id))) {
    return refuse(apiErrorCode.department_name_taken);
  }
  return null;
}

async function splitTheOnlyDepartment(
  tx: Prisma.TransactionClient,
  only: DepartmentKey & HoursSource,
  { name, currentDepartmentName }: { name: string; currentDepartmentName: string },
): Promise<Saved | Refused<'department_name_taken'>> {
  const namesClash = departmentNameKey(name) === departmentNameKey(currentDepartmentName);
  if (
    namesClash ||
    (await isDepartmentNameTaken(tx, only.venueId, currentDepartmentName, only.id)) ||
    (await isDepartmentNameTaken(tx, only.venueId, name, only.id))
  ) {
    return refuse(apiErrorCode.department_name_taken);
  }
  await updateDepartment(tx, only.id, { name: currentDepartmentName });
  return createWithHoursOf(tx, only.venueId, name, only);
}

async function hoursSource(
  tx: Prisma.TransactionClient,
  venueId: string,
  departments: HoursSource[],
  copyHoursFrom: string | undefined,
): Promise<HoursSource | undefined> {
  if (copyHoursFrom === undefined) return departments[0];
  return (await findActiveDepartment(tx, venueId, copyHoursFrom)) ?? undefined;
}

export function createDepartmentService({ db, clock }: { db: Db; clock: Clock }) {
  function withVenueLocked<Result>(
    venueId: string,
    work: (tx: Prisma.TransactionClient) => Promise<Result>,
  ): Promise<Result> {
    return db.$transaction(async (tx) => {
      await lockVenueUntilCommit(tx, venueId);
      return work(tx);
    });
  }

  return {
    departmentOf(venueId: string, id: string) {
      return findDepartmentOfVenue(db, venueId, id);
    },

    async firstDepartmentOf(venueId: string) {
      return { ...(await findFirstActiveDepartment(db, venueId)), venueId };
    },

    list(venueId: string): Promise<Department[]> {
      return findActiveDepartments(db, venueId);
    },

    add(
      venueId: string,
      { name, currentDepartmentName, copyHoursFrom }: NewDepartment,
    ): Promise<Saved | Refused<AddRefusal>> {
      return withVenueLocked(venueId, async (tx) => {
        const departments = await findActiveDepartments(tx, venueId);
        if (departments.length >= DEPARTMENT_LIMIT) {
          return refuse(apiErrorCode.department_limit_reached);
        }
        const source = await hoursSource(tx, venueId, departments, copyHoursFrom);
        if (!source) return refuse(apiErrorCode.not_found);
        if (currentDepartmentName === undefined) {
          return addNamed(tx, venueId, name, source);
        }
        const [only, ...others] = departments;
        if (!only || others.length > 0) {
          return refuse(apiErrorCode.invalid_request);
        }
        return splitTheOnlyDepartment(tx, { ...only, venueId }, { name, currentDepartmentName });
      });
    },

    update(
      key: DepartmentKey,
      changes: UpdateDepartment,
    ): Promise<Saved | Refused<'not_found' | 'department_name_taken'>> {
      const now = clock.now();
      return withVenueLocked(key.venueId, async (tx) => {
        const refused = await updateRefusal(tx, key, changes);
        if (refused) return refused;
        const department = await updateDepartment(tx, key.id, changes);
        if (changes.closeDownMinutes !== undefined) await moveUntilCloseShiftsToClose(tx, key.venueId, now);
        return { ok: true, department };
      });
    },

    archive(key: DepartmentKey): Promise<{ ok: true } | Refused<ArchiveRefusal>> {
      const now = clock.now();
      return withVenueLocked(key.venueId, async (tx) => {
        const refused = await archiveRefusal(tx, key, now);
        if (refused) return refused;
        await archiveDepartment(tx, key.id, now);
        await moveUntilCloseShiftsToClose(tx, key.venueId, now);
        return { ok: true };
      });
    },
  };
}

export type DepartmentService = ReturnType<typeof createDepartmentService>;
