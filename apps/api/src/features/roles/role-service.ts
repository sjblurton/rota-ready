import { apiErrorCode, ROLE_LIMIT, roleNameKey, type NewRole, type Role } from '@rota-ready/shared';
import { isPrismaError, type Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockVenueUntilCommit } from '#src/features/venues/venue-data.js';
import { countRoles, createRole, fillRolesFromText, findRoles } from './role-data.js';

export function createRoleService({ db }: { db: Db }) {
  return {
    async list(venueId: string): Promise<Role[]> {
      await fillRolesFromText(db, venueId);
      return findRoles(db, venueId);
    },

    async add(
      venueId: string,
      { name }: NewRole,
    ): Promise<{ ok: true; role: Role } | Refused<'role_name_taken' | 'role_limit_reached'>> {
      try {
        return await db.$transaction(async (tx) => {
          await lockVenueUntilCommit(tx, venueId);
          if ((await countRoles(tx, venueId)) >= ROLE_LIMIT) return refuse(apiErrorCode.role_limit_reached);
          return { ok: true, role: await createRole(tx, venueId, name, roleNameKey(name)) };
        });
      } catch (error) {
        if (isPrismaError(error, 'P2002')) return refuse(apiErrorCode.role_name_taken);
        throw error;
      }
    },
  };
}

export type RoleService = ReturnType<typeof createRoleService>;
