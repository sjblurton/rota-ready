import type { Db } from '#src/lib/db.js';
import { findManagersWithAccess } from '#src/modules/managers/manager-data.js';

export function createListManagersService({ db }: { db: Db }) {
  return function listManagers(venueId: string) {
    return findManagersWithAccess(db, venueId);
  };
}

export type ListManagersService = ReturnType<typeof createListManagersService>;
