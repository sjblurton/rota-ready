import type { Db } from '#src/lib/db.js';
import { findUser } from './user-data.js';

export function createUserService({ db }: { db: Db }) {
  return {
    find(userId: string) {
      return findUser(db, userId);
    },
  };
}
