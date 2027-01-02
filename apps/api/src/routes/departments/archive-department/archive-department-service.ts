import { apiErrorCode } from '@rota-ready/shared';
import type { Prisma } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import {
  findActiveDepartment,
  hasSeveralActiveDepartments,
  type DepartmentKey,
} from '#src/modules/departments/department-data.js';
import { deleteAccessToDepartment } from '#src/modules/managers/manager-data.js';
import { settleUnsentChangesOfDepartment } from '#src/modules/shift-notifications/settle-unsent-changes.js';
import { lockPublishedRotasOfDepartmentUntilCommit } from '#src/modules/rotas/rota-data.js';
import { lockVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import { archiveDepartment, hasActiveRoles, hasShiftEndingAfter } from './archive-department-data.js';

type ArchiveRefusal = 'not_found' | 'department_is_last' | 'department_has_roles' | 'department_has_upcoming_shifts';

async function archiveRefusal(
  tx: Prisma.TransactionClient,
  { id, venueId }: DepartmentKey,
  now: Date,
): Promise<Refused<ArchiveRefusal> | null> {
  if (!(await findActiveDepartment(tx, { venueId, id }))) {
    return refuse(apiErrorCode.not_found);
  }
  if (!(await hasSeveralActiveDepartments(tx, venueId))) {
    return refuse(apiErrorCode.department_is_last);
  }
  if (await hasActiveRoles(tx, id)) {
    return refuse(apiErrorCode.department_has_roles);
  }
  if (await hasShiftEndingAfter(tx, id, now)) {
    return refuse(apiErrorCode.department_has_upcoming_shifts);
  }
  return null;
}

type CreateArchiveDepartmentServiceArguments = { db: Db; clock: Clock };

export function createArchiveDepartmentService({ db, clock }: CreateArchiveDepartmentServiceArguments) {
  return function archiveDepartmentInVenue(key: DepartmentKey): Promise<Refused<ArchiveRefusal> | { ok: true }> {
    const now = clock.now();
    return db.$transaction(async (tx) => {
      await lockPublishedRotasOfDepartmentUntilCommit(tx, key.id);
      await lockVenueUntilCommit(tx, key.venueId);
      const refused = await archiveRefusal(tx, key, now);
      if (refused) {
        return refused;
      }
      await settleUnsentChangesOfDepartment(tx, key.id);
      await archiveDepartment(tx, key.id, now);
      await deleteAccessToDepartment(tx, key.id);
      return { ok: true };
    });
  };
}

export type ArchiveDepartmentService = ReturnType<typeof createArchiveDepartmentService>;
