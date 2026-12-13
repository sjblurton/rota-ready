import type { Db } from '#src/lib/db.js';
import { findVenuesOfUser } from './list-venues-data.js';

export function createListVenuesService({ db }: { db: Db }) {
  return function listVenues(userId: string) {
    return findVenuesOfUser(db, userId);
  };
}

export type ListVenuesService = ReturnType<typeof createListVenuesService>;
