import type { Db } from '#src/lib/db.js';
import { findRecentErrorGroups } from './list-errors-data.js';

export function createListErrorsService({ db }: { db: Db }) {
  return function listErrors() {
    return findRecentErrorGroups(db);
  };
}

export type ListErrorsService = ReturnType<typeof createListErrorsService>;
