import { apiErrorCode, roleNameKey, type RenameRole, type Role } from '@rota-ready/shared';
import type { Db, DbClient } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import { findActiveRole, findRoleNamed } from '#src/modules/roles/role-data.js';
import type { RoleKey } from '#src/modules/roles/role-key.js';
import { renameRole } from './rename-role-data.js';

type RenameUnlessTakenArguments = { venueId: string; id: string; name: string };

async function renameUnlessTaken(
  db: DbClient,
  { venueId, id, name }: RenameUnlessTakenArguments,
): Promise<Refused<'role_name_taken'> | { ok: true; role: Role }> {
  const nameKey = roleNameKey(name);
  const holder = await findRoleNamed(db, { venueId, nameKey });
  if (holder && holder.id !== id) {
    return refuse(apiErrorCode.role_name_taken);
  }
  return { ok: true, role: await renameRole(db, { id, name, nameKey }) };
}

export function createRenameRoleService({ db }: { db: Db }) {
  return function renameRoleInVenue(
    { id, venueId }: RoleKey,
    { name }: RenameRole,
  ): Promise<Refused<'not_found' | 'role_name_taken'> | { ok: true; role: Role }> {
    return db.$transaction(async (tx) => {
      await lockVenueUntilCommit(tx, venueId);
      const role = await findActiveRole(tx, { venueId, id });
      if (!role) {
        return refuse(apiErrorCode.not_found);
      }
      return renameUnlessTaken(tx, { venueId, id: role.id, name });
    });
  };
}

export type RenameRoleService = ReturnType<typeof createRenameRoleService>;
