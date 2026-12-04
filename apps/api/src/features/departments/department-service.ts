import {
  apiErrorCode,
  DEPARTMENT_LIMIT,
  departmentNameKey,
  type Department,
  type NewDepartment,
  type RenameDepartment,
} from '@rota-ready/shared';
import type { Prisma } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockVenueUntilCommit } from '#src/features/venues/venue-data.js';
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
  renameDepartment,
} from './department-data.js';

interface DepartmentKey {
  id: string;
  venueId: string;
}

type Saved = { ok: true; department: Department };

type AddRefusal = 'invalid_request' | 'department_name_taken' | 'department_limit_reached';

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

async function addNamed(
  tx: Prisma.TransactionClient,
  venueId: string,
  name: string,
): Promise<Saved | Refused<'department_name_taken'>> {
  if (await isDepartmentNameTaken(tx, venueId, name)) {
    return refuse(apiErrorCode.department_name_taken);
  }
  return { ok: true, department: await createDepartment(tx, venueId, name) };
}

async function renameUnlessTaken(
  tx: Prisma.TransactionClient,
  { id, venueId }: DepartmentKey,
  name: string,
): Promise<Saved | Refused<'department_name_taken'>> {
  if (await isDepartmentNameTaken(tx, venueId, name, id)) {
    return refuse(apiErrorCode.department_name_taken);
  }
  return { ok: true, department: await renameDepartment(tx, id, name) };
}

async function splitTheOnlyDepartment(
  tx: Prisma.TransactionClient,
  only: DepartmentKey,
  { name, currentDepartmentName }: Required<NewDepartment>,
): Promise<Saved | Refused<'department_name_taken'>> {
  const namesClash = departmentNameKey(name) === departmentNameKey(currentDepartmentName);
  if (
    namesClash ||
    (await isDepartmentNameTaken(tx, only.venueId, currentDepartmentName, only.id)) ||
    (await isDepartmentNameTaken(tx, only.venueId, name, only.id))
  ) {
    return refuse(apiErrorCode.department_name_taken);
  }
  await renameDepartment(tx, only.id, currentDepartmentName);
  return { ok: true, department: await createDepartment(tx, only.venueId, name) };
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

    add(venueId: string, { name, currentDepartmentName }: NewDepartment): Promise<Saved | Refused<AddRefusal>> {
      return withVenueLocked(venueId, async (tx) => {
        const departments = await findActiveDepartments(tx, venueId);
        if (departments.length >= DEPARTMENT_LIMIT) {
          return refuse(apiErrorCode.department_limit_reached);
        }
        if (currentDepartmentName === undefined) {
          return addNamed(tx, venueId, name);
        }
        const [only, ...others] = departments;
        if (!only || others.length > 0) {
          return refuse(apiErrorCode.invalid_request);
        }
        return splitTheOnlyDepartment(tx, { id: only.id, venueId }, { name, currentDepartmentName });
      });
    },

    rename(
      key: DepartmentKey,
      { name }: RenameDepartment,
    ): Promise<Saved | Refused<'not_found' | 'department_name_taken'>> {
      return withVenueLocked(key.venueId, async (tx) => {
        if (!(await findActiveDepartment(tx, key.venueId, key.id))) {
          return refuse(apiErrorCode.not_found);
        }
        return renameUnlessTaken(tx, key, name);
      });
    },

    archive(key: DepartmentKey): Promise<{ ok: true } | Refused<ArchiveRefusal>> {
      const now = clock.now();
      return withVenueLocked(key.venueId, async (tx) => {
        const refused = await archiveRefusal(tx, key, now);
        if (refused) return refused;
        await archiveDepartment(tx, key.id, now);
        return { ok: true };
      });
    },
  };
}

export type DepartmentService = ReturnType<typeof createDepartmentService>;
