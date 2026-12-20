import { apiErrorCode, type UpdateDepartment } from '@rota-ready/shared';
import type { Prisma } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { afterHoursChange } from '#src/modules/until-close/until-close.js';
import {
  findActiveDepartment,
  isDepartmentNameTaken,
  updateDepartment,
  type DepartmentKey,
} from '#src/modules/departments/department-data.js';
import { withVenueLocked, type SavedDepartment } from '#src/modules/departments/department-service.js';

async function updateRefusal(
  tx: Prisma.TransactionClient,
  { id, venueId }: DepartmentKey,
  { name }: UpdateDepartment,
): Promise<Refused<'not_found' | 'department_name_taken'> | null> {
  if (!(await findActiveDepartment(tx, { venueId, id }))) {
    return refuse(apiErrorCode.not_found);
  }
  if (name !== undefined && (await isDepartmentNameTaken(tx, { venueId, name, exceptId: id }))) {
    return refuse(apiErrorCode.department_name_taken);
  }
  return null;
}

type CreateUpdateDepartmentServiceArguments = { db: Db; clock: Clock };

export function createUpdateDepartmentService({ db, clock }: CreateUpdateDepartmentServiceArguments) {
  return function updateDepartmentInVenue(
    key: DepartmentKey,
    changes: UpdateDepartment,
  ): Promise<SavedDepartment | Refused<'not_found' | 'department_name_taken'>> {
    const now = clock.now();
    return withVenueLocked(db, key.venueId, async (tx) => {
      const refused = await updateRefusal(tx, key, changes);
      if (refused) {
        return refused;
      }
      const department = await updateDepartment(tx, key.id, changes);
      if (changes.closeDownMinutes !== undefined) {
        await afterHoursChange(tx, { venueId: key.venueId, departmentId: key.id }, now);
      }
      return { ok: true, department };
    });
  };
}

export type UpdateDepartmentService = ReturnType<typeof createUpdateDepartmentService>;
