import { apiErrorCode } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import {
  lockActiveStaffMemberUntilCommit,
  updateActiveStaffMember,
  type StaffMemberKey,
} from '#src/modules/staff-members/staff-member-data.js';
import { newStaffLinkColumns } from '#src/modules/staff-members/staff-member-service.js';

type CreateRegenerateStaffLinkServiceArguments = { db: Db; staffLinkKey: Buffer };

export function createRegenerateStaffLinkService({ db, staffLinkKey }: CreateRegenerateStaffLinkServiceArguments) {
  return function regenerateStaffLink(
    key: StaffMemberKey,
  ): Promise<Refused<'not_found'> | { ok: true; token: string }> {
    const { token, columns } = newStaffLinkColumns(staffLinkKey);
    return db.$transaction(async (tx) => {
      if (!(await lockActiveStaffMemberUntilCommit(tx, key))) {
        return refuse(apiErrorCode.not_found);
      }
      await updateActiveStaffMember(tx, key, columns);
      return { ok: true, token };
    });
  };
}

export type RegenerateStaffLinkService = ReturnType<typeof createRegenerateStaffLinkService>;
