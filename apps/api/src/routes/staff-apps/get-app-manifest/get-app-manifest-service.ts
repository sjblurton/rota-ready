import { apiErrorCode, staffAppOf } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse } from '#src/lib/service-result.js';
import { findVenueOfStaffMember } from '#src/modules/staff-members/staff-member-data.js';

export function createGetAppManifestService({ db }: { db: Db }) {
  return async function getAppManifest(staffMemberId: string) {
    const staffMember = await findVenueOfStaffMember(db, staffMemberId);
    if (!staffMember) {
      return refuse(apiErrorCode.not_found);
    }
    return { ok: true as const, app: staffAppOf(staffMember.venue) };
  };
}

export type GetAppManifestService = ReturnType<typeof createGetAppManifestService>;
