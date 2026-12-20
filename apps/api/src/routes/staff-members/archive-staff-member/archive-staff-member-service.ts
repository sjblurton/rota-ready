import { apiErrorCode } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import {
  lockActiveStaffMemberUntilCommit,
  updateActiveStaffMember,
  type StaffMemberKey,
} from '#src/modules/staff-members/staff-member-data.js';
import { hasShiftEndingAfter } from './archive-staff-member-data.js';

type CreateArchiveStaffMemberServiceArguments = { db: Db; clock: Clock };

export function createArchiveStaffMemberService({ db, clock }: CreateArchiveStaffMemberServiceArguments) {
  return async function archiveStaffMember(
    key: StaffMemberKey,
  ): Promise<Refused<'not_found' | 'staff_member_has_upcoming_shifts'> | { ok: true }> {
    const now = clock.now();
    return db.$transaction(async (tx) => {
      if (!(await lockActiveStaffMemberUntilCommit(tx, key))) {
        return refuse(apiErrorCode.not_found);
      }
      if (await hasShiftEndingAfter(tx, key.id, now)) {
        return refuse(apiErrorCode.staff_member_has_upcoming_shifts);
      }
      await updateActiveStaffMember(tx, key, { archivedAt: now, email: null });
      return { ok: true };
    });
  };
}

export type ArchiveStaffMemberService = ReturnType<typeof createArchiveStaffMemberService>;
