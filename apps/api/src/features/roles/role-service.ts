import {
  apiErrorCode,
  byRoleName,
  ROLE_LIMIT,
  roleNameKey,
  type MergeRole,
  type NewRole,
  type RenameRole,
  type Role,
} from '@rota-ready/shared';
import { isPrismaError, type Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockVenueUntilCommit } from '#src/features/venues/venue-data.js';
import {
  countRoles,
  createRole,
  deleteRole,
  findRole,
  findRoles,
  moveRoleAssignments,
  renameRole,
} from './role-data.js';

export interface RoleKey {
  id: string;
  venueId: string;
}

export function createRoleService({ db }: { db: Db }) {
  return {
    async list(venueId: string): Promise<Role[]> {
      return (await findRoles(db, venueId)).sort(byRoleName);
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

    async rename(
      { id, venueId }: RoleKey,
      { name }: RenameRole,
    ): Promise<{ ok: true; role: Role } | Refused<'not_found' | 'role_name_taken'>> {
      try {
        return { ok: true, role: await renameRole(db, venueId, id, name, roleNameKey(name)) };
      } catch (error) {
        if (isPrismaError(error, 'P2025')) return refuse(apiErrorCode.not_found);
        if (isPrismaError(error, 'P2002')) return refuse(apiErrorCode.role_name_taken);
        throw error;
      }
    },

    async merge(
      { id, venueId }: RoleKey,
      { intoRoleId }: MergeRole,
    ): Promise<{ ok: true; role: Role } | Refused<'not_found' | 'invalid_request'>> {
      if (id === intoRoleId) return refuse(apiErrorCode.invalid_request);
      return db.$transaction(async (tx) => {
        await lockVenueUntilCommit(tx, venueId);
        const merged = await findRole(tx, venueId, id);
        const kept = await findRole(tx, venueId, intoRoleId);
        if (!merged || !kept) return refuse(apiErrorCode.not_found);
        await moveRoleAssignments(tx, venueId, merged.id, kept.id);
        await deleteRole(tx, merged.id);
        return { ok: true, role: kept };
      });
    },
  };
}

export type RoleService = ReturnType<typeof createRoleService>;
