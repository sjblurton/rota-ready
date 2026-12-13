import type { Identity } from '#src/lib/auth.js';
import type { DbClient } from '#src/lib/db.js';

export function upsertUser(db: DbClient, { userId, email }: Identity) {
  return db.user.upsert({
    where: { id: userId },
    create: { id: userId, email },
    update: { email },
  });
}
