import type { DbClient } from '#src/lib/db.js';

export function findErrorGroup(db: DbClient, groupId: string) {
  return db.errorGroup.findUnique({ where: { id: groupId } });
}

type SetErrorGroupMutedAtArguments = { groupId: string; mutedAt: Date };

export function setErrorGroupMutedAt(db: DbClient, { groupId, mutedAt }: SetErrorGroupMutedAtArguments) {
  return db.errorGroup.update({ where: { id: groupId }, data: { mutedAt } });
}
