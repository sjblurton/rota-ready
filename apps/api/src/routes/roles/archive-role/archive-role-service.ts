import { apiErrorCode } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import { findActiveRole } from '#src/modules/roles/role-data.js';
import type { RoleKey } from '#src/modules/roles/role-key.js';
import { archiveRole, isUsualRoleOfActiveStaff } from './archive-role-data.js';

type CreateArchiveRoleServiceArgs = { db: Db; clock: Clock };

export function createArchiveRoleService({ db, clock }: CreateArchiveRoleServiceArgs) {
  return async function archiveRoleInVenue({
    id,
    venueId,
  }: RoleKey): Promise<{ ok: true } | Refused<'not_found' | 'role_is_usual_role'>> {
    return db.$transaction(async (tx) => {
      await lockVenueUntilCommit(tx, venueId);
      const role = await findActiveRole(tx, { venueId, id });
      if (!role) return refuse(apiErrorCode.not_found);
      if (await isUsualRoleOfActiveStaff(tx, role.id)) return refuse(apiErrorCode.role_is_usual_role);
      await archiveRole(tx, role.id, clock.now());
      return { ok: true };
    });
  };
}

export type ArchiveRoleService = ReturnType<typeof createArchiveRoleService>;
