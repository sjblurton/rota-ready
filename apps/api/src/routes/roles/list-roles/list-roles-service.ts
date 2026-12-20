import { byRoleName, type Role } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { findActiveRoles } from './list-roles-data.js';

export function createListRolesService({ db }: { db: Db }) {
  return async function listRoles(venueId: string): Promise<Role[]> {
    const roles = await findActiveRoles(db, venueId);
    return roles.toSorted(byRoleName);
  };
}

export type ListRolesService = ReturnType<typeof createListRolesService>;
