import { apiErrorCode, departmentAccessChoice, planAllows, type SetManagerAccessRequest } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { findActiveDepartment } from '#src/modules/departments/department-data.js';
import { withVenueLocked } from '#src/modules/departments/department-service.js';
import { deleteDepartmentAccess, isManagerOfVenue, saveDepartmentAccess } from '#src/modules/managers/manager-data.js';

interface AccessTarget {
  venue: Venue;
  managerId: string;
  departmentId: string;
}

export function createSetManagerAccessService({ db }: { db: Db }) {
  return function setManagerAccess(
    { venue, managerId, departmentId }: AccessTarget,
    { level }: SetManagerAccessRequest,
  ): Promise<Refused<'not_found' | 'not_in_plan'> | { ok: true }> {
    return withVenueLocked(db, venue.id, async (tx) => {
      if (
        !(await isManagerOfVenue(tx, { venueId: venue.id, userId: managerId })) ||
        !(await findActiveDepartment(tx, { venueId: venue.id, id: departmentId }))
      ) {
        return refuse(apiErrorCode.not_found);
      }
      if (!planAllows[venue.plan].managersAllowed) {
        return refuse(apiErrorCode.not_in_plan);
      }
      const access = { userId: managerId, departmentId };
      if (level === departmentAccessChoice.none) {
        await deleteDepartmentAccess(tx, access);
      } else {
        await saveDepartmentAccess(tx, access, level);
      }
      return { ok: true };
    });
  };
}

export type SetManagerAccessService = ReturnType<typeof createSetManagerAccessService>;
