import type { Identity } from '#src/lib/auth.js';
import type { Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';

export function findUser(db: DbClient, id: string) {
  return db.user.findUnique({ where: { id } });
}

export function upsertUser(db: DbClient, { userId, email }: Identity) {
  return db.user.upsert({
    where: { id: userId },
    create: { id: userId, email },
    update: { email },
  });
}

export async function lockUserUntilCommit(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw`SELECT 1 FROM users WHERE id = ${userId}::uuid FOR NO KEY UPDATE`;
}
