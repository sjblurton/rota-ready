import { apiErrorCode } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { findStaffMemberByTokenHash } from './staff-link-data.js';
import { hashStaffLinkToken } from './staff-link-token.js';

export type LinkedStaffMember = NonNullable<Awaited<ReturnType<typeof findStaffMemberByTokenHash>>>;

export function createStaffLinkService({ db }: { db: Db }) {
  return {
    async staffMemberFor(
      token: string,
    ): Promise<{ ok: true; staffMember: LinkedStaffMember } | Refused<'not_found'>> {
      const staffMember = await findStaffMemberByTokenHash(db, hashStaffLinkToken(token));
      if (!staffMember || staffMember.archivedAt) return refuse(apiErrorCode.not_found);
      return { ok: true, staffMember };
    },
  };
}

export type StaffLinkService = ReturnType<typeof createStaffLinkService>;
