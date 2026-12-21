import type { DbClient } from '#src/lib/db.js';

export function findErrorGroup(db: DbClient, groupId: string) {
  return db.errorGroup.findUnique({ where: { id: groupId } });
}

export function setErrorGroupMutedAt(db: DbClient, { groupId, mutedAt }: { groupId: string; mutedAt: Date }) {
  return db.errorGroup.update({ where: { id: groupId }, data: { mutedAt } });
}
