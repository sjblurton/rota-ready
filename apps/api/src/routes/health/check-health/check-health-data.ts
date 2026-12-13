import type { Db } from '#src/lib/db.js';

export function pingDatabase(db: Db) {
  return db.$queryRaw`SELECT 1`;
}
