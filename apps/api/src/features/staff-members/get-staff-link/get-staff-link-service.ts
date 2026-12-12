import { apiErrorCode } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import type { StaffMemberKey } from '#src/features/staff-members/staff-member-data.js';
import type { StaffMemberService } from '#src/features/staff-members/staff-member-service.js';
import { findActiveStaffMember } from './get-staff-link-data.js';

export function createGetStaffLinkService({ db, staffMembers }: { db: Db; staffMembers: StaffMemberService }) {
  return async function getStaffLink(key: StaffMemberKey): Promise<{ ok: true; token: string } | Refused<'not_found'>> {
    const staffMember = await findActiveStaffMember(db, key);
    if (!staffMember) return refuse(apiErrorCode.not_found);
    return { ok: true, token: await staffMembers.staffLinkTokenOf(staffMember) };
  };
}

export type GetStaffLinkService = ReturnType<typeof createGetStaffLinkService>;
