import { byRoleName, type Role } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { findActiveRoles } from './list-roles-data.js';

type ListRolesArguments = { venueId: string; managerUserId: string | null };

export function createListRolesService({ db }: { db: Db }) {
  return async function listRoles(asked: ListRolesArguments): Promise<Role[]> {
    const roles = await findActiveRoles(db, asked);
    return roles.toSorted(byRoleName);
  };
}

export type ListRolesService = ReturnType<typeof createListRolesService>;
