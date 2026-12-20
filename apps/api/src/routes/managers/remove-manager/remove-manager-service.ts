import { apiErrorCode } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { withVenueLocked } from '#src/modules/departments/department-service.js';
import { isManagerOfVenue, removeManagerFromVenue } from '#src/modules/managers/manager-data.js';

type RemoveManagerArguments = { venueId: string; managerId: string };

export function createRemoveManagerService({ db }: { db: Db }) {
  return function removeManager({
    venueId,
    managerId,
  }: RemoveManagerArguments): Promise<Refused<'not_found'> | { ok: true }> {
    return withVenueLocked(db, venueId, async (tx) => {
      if (!(await isManagerOfVenue(tx, { venueId, userId: managerId }))) {
        return refuse(apiErrorCode.not_found);
      }
      await removeManagerFromVenue(tx, { venueId, userId: managerId });
      return { ok: true };
    });
  };
}

export type RemoveManagerService = ReturnType<typeof createRemoveManagerService>;
