import type { Identity } from '#src/lib/auth.js';
import type { Db } from '#src/lib/db.js';
import { upsertUser } from './record-sign-in-data.js';

export function createRecordSignInService({ db }: { db: Db }) {
  return function recordSignIn(identity: Identity) {
    return upsertUser(db, identity);
  };
}

export type RecordSignInService = ReturnType<typeof createRecordSignInService>;
