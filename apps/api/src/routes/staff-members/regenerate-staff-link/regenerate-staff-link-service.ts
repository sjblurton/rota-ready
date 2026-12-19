import { apiErrorCode } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import {
  lockActiveStaffMemberUntilCommit,
  updateActiveStaffMember,
  type StaffMemberKey,
} from '#src/modules/staff-members/staff-member-data.js';
import { newStaffLinkColumns } from '#src/modules/staff-members/staff-member-service.js';

type CreateRegenerateStaffLinkServiceArgs = { db: Db; staffLinkKey: Buffer };

export function createRegenerateStaffLinkService({ db, staffLinkKey }: CreateRegenerateStaffLinkServiceArgs) {
  return function regenerateStaffLink(
    key: StaffMemberKey,
  ): Promise<{ ok: true; token: string } | Refused<'not_found'>> {
    const { token, columns } = newStaffLinkColumns(staffLinkKey);
    return db.$transaction(async (tx) => {
      if (!(await lockActiveStaffMemberUntilCommit(tx, key))) return refuse(apiErrorCode.not_found);
      await updateActiveStaffMember(tx, key, columns);
      return { ok: true, token };
    });
  };
}

export type RegenerateStaffLinkService = ReturnType<typeof createRegenerateStaffLinkService>;
