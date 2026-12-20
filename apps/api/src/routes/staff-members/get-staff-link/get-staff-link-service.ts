import { apiErrorCode } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import type { StaffMemberKey } from '#src/modules/staff-members/staff-member-data.js';
import type { StaffMemberService } from '#src/modules/staff-members/staff-member-service.js';
import { findActiveStaffMember } from './get-staff-link-data.js';

type CreateGetStaffLinkServiceArguments = { db: Db; staffMembers: StaffMemberService };

export function createGetStaffLinkService({ db, staffMembers }: CreateGetStaffLinkServiceArguments) {
  return async function getStaffLink(key: StaffMemberKey): Promise<Refused<'not_found'> | { ok: true; token: string }> {
    const staffMember = await findActiveStaffMember(db, key);
    if (!staffMember) {
      return refuse(apiErrorCode.not_found);
    }
    return { ok: true, token: await staffMembers.staffLinkTokenOf(staffMember) };
  };
}

export type GetStaffLinkService = ReturnType<typeof createGetStaffLinkService>;
