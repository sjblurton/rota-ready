import { apiErrorCode } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse } from '#src/lib/service-result.js';
import { findVenueNameOfStaffMember } from '#src/modules/staff-members/staff-member-data.js';

export function createGetAppManifestService({ db }: { db: Db }) {
  return async function getAppManifest(staffMemberId: string) {
    const staffMember = await findVenueNameOfStaffMember(db, staffMemberId);
    if (!staffMember) {
      return refuse(apiErrorCode.not_found);
    }
    return { ok: true as const, venueName: staffMember.venue.name };
  };
}

export type GetAppManifestService = ReturnType<typeof createGetAppManifestService>;
